import type {
  DiagnoseRequest,
  GenerateQuestionsRequest,
  IndirectTaskAnswer,
  Issue,
  LaborSavingProcessAnswer,
  ReadProcessLinksRequest,
  StrengthAnswer,
  ValueCreationProcessAnswer,
} from "@uchino-dx/api-contract";
import {
  getStrengthAnswer,
  getTaskAnswer,
  type InputDraft,
  type IssueDraft,
  listEnteredStrengths,
} from "../domain/draft";
import type { SelectedTasks } from "../domain/progress";
import { findQuestion } from "../domain/questions";
import { toWorkload } from "../domain/workload";
import { assertNever } from "../utils/assertNever";

function toIssue(issue: IssueDraft): Issue {
  switch (issue.status) {
    case "yes":
      return { hasIssue: true, detail: issue.detail.trim() };
    case "no":
      return { hasIssue: false };
    case "unanswered":
      throw new Error("困りごとの有無が未回答のまま診断を送ろうとした");
    default:
      return assertNever(issue.status);
  }
}

function buildStrengthAnswers(draft: InputDraft, processId: string): readonly StrengthAnswer[] {
  return listEnteredStrengths(draft).map((strength) => {
    const question = findQuestion(draft.questions, processId, strength);
    if (!question) throw new Error(`質問が生成されていません: ${processId}`);
    const answer = getStrengthAnswer(draft, processId, strength);
    return {
      strength,
      question: question.question,
      answer: answer.mode === "unknown" ? { kind: "unknown" } : { kind: "text", text: answer.text.trim() },
    };
  });
}

/** 質問生成 API のリクエスト。 */
export function buildGenerateQuestionsRequest(
  draft: InputDraft,
  valueCreationProcessIds: readonly string[],
): GenerateQuestionsRequest {
  return { businessId: draft.businessId, strengths: listEnteredStrengths(draft), processIds: valueCreationProcessIds };
}

function buildValueCreationAnswers(draft: InputDraft, tasks: SelectedTasks): readonly ValueCreationProcessAnswer[] {
  return tasks.processes
    .filter((process) => process.diagnosisType === "value_creation")
    .map((process) => ({
      processId: process.id,
      answers: buildStrengthAnswers(draft, process.id),
      systemization: getTaskAnswer(draft.processAnswers, process.id).systemization,
    }));
}

function buildLaborSavingAnswers(draft: InputDraft, tasks: SelectedTasks): readonly LaborSavingProcessAnswer[] {
  return tasks.processes
    .filter((process) => process.diagnosisType === "labor_saving")
    .map((process) => {
      const answer = getTaskAnswer(draft.processAnswers, process.id);
      return {
        processId: process.id,
        issue: toIssue(answer.issue),
        workload: toWorkload(answer.workload),
        systemization: answer.systemization,
      };
    });
}

function buildIndirectTaskAnswers(draft: InputDraft, tasks: SelectedTasks): readonly IndirectTaskAnswer[] {
  return tasks.indirectTasks.map((task) => {
    const answer = getTaskAnswer(draft.indirectTaskAnswers, task.id);
    return {
      indirectTaskId: task.id,
      issue: toIssue(answer.issue),
      workload: toWorkload(answer.workload),
      systemization: answer.systemization,
    };
  });
}

/** 診断送信 API のリクエスト。 */
export function buildDiagnoseRequest(draft: InputDraft, tasks: SelectedTasks): DiagnoseRequest {
  return {
    businessId: draft.businessId,
    selectedFormIds: draft.selectedFormIds,
    strengths: listEnteredStrengths(draft),
    valueCreationProcesses: buildValueCreationAnswers(draft, tasks),
    laborSavingProcesses: buildLaborSavingAnswers(draft, tasks),
    indirectTasks: buildIndirectTaskAnswers(draft, tasks),
  };
}

/** プロセスのつながりの読み取り API のリクエスト。回答された固有プロセスだけを渡す。 */
export function buildReadProcessLinksRequest(draft: InputDraft, tasks: SelectedTasks): ReadProcessLinksRequest {
  return {
    businessId: draft.businessId,
    valueCreationProcesses: buildValueCreationAnswers(draft, tasks),
    laborSavingProcesses: buildLaborSavingAnswers(draft, tasks).map(({ processId, systemization }) => ({
      processId,
      systemization,
    })),
  };
}
