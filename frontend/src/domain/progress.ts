import type { IndirectTaskItem, ProcessItem } from "@uchino-dx/api-contract";
import { assertNever } from "../utils/assertNever";
import {
  getStrengthAnswer,
  getTaskAnswer,
  INPUT_STEPS,
  type InputDraft,
  type IssueDraft,
  listEnteredStrengths,
  type StrengthAnswerDraft,
} from "./draft";
import { listQuestionsForStrengths } from "./questions";

/** 診断の送信に使う、選択済みの業務と間接業務。診断マスターの表示順。 */
export type SelectedTasks = {
  readonly processes: readonly ProcessItem[];
  readonly indirectTasks: readonly IndirectTaskItem[];
};

/** 選択した業務を、診断マスターの表示順に並べる。診断マスターに無いIDは除く。 */
export function listSelectedProcesses(draft: InputDraft, candidates: readonly ProcessItem[]): readonly ProcessItem[] {
  return candidates.filter((process) => draft.selectedProcessIds.includes(process.id));
}

/** 工夫を記入したときと、工夫がないと選んだときに回答済みとする。 */
export function isStrengthAnswered(answer: StrengthAnswerDraft): boolean {
  return answer.mode === "unknown" || (answer.mode === "text" && answer.text.trim() !== "");
}

/** 困りごとの有無を選んだときに回答済みとする。 */
export function isIssueAnswered(issue: IssueDraft): boolean {
  return issue.status !== "unanswered";
}

/**
 * 業務の回答が完了しているか。価値創出は、質問がある強みの質問すべてに答えたとき、省力化は困りごとの有無を答えたとき完了とする。
 * 価値創出で質問がある強みが無いときは、答える質問が無いため、完了とする。
 */
function isProcessAnswered(draft: InputDraft, process: ProcessItem): boolean {
  switch (process.diagnosisType) {
    case "labor_saving":
      return isIssueAnswered(getTaskAnswer(draft.processAnswers, process.id).issue);
    case "value_creation":
      return listQuestionsForStrengths(draft.questions, process.id, listEnteredStrengths(draft)).every(({ strength }) =>
        isStrengthAnswered(getStrengthAnswer(draft, process.id, strength)),
      );
    default:
      return assertNever(process.diagnosisType);
  }
}

/** 現在の部門で回答が必要な業務のIDを、画面の表示順に返す。 */
export function listUnansweredTaskIds(draft: InputDraft, selected: SelectedTasks): ReadonlySet<string> {
  const unanswered = new Set<string>();
  if (draft.step === INPUT_STEPS.businessDivision) {
    for (const process of selected.processes) {
      if (!isProcessAnswered(draft, process)) unanswered.add(process.id);
    }
  }
  if (draft.step === INPUT_STEPS.indirectDepartment) {
    for (const task of selected.indirectTasks) {
      if (!isIssueAnswered(getTaskAnswer(draft.indirectTaskAnswers, task.id).issue)) unanswered.add(task.id);
    }
  }
  return unanswered;
}

/** 選択した価値創出のプロセスのID。 */
export function listValueCreationProcessIds(selected: readonly ProcessItem[]): readonly string[] {
  return selected.filter((process) => process.diagnosisType === "value_creation").map((process) => process.id);
}
