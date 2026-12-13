import type { IndirectTaskItem, ProcessItem } from "@uchino-dx/api-contract";
import { assertNever } from "../utils/assertNever";
import { getStrengthAnswer, getTaskAnswer, type InputDraft, listEnteredStrengths } from "./draft";
import { findQuestion } from "./questions";

/** 診断の送信に使う、選択済みの業務と間接業務。診断マスターの表示順。 */
export type SelectedTasks = {
  readonly processes: readonly ProcessItem[];
  readonly indirectTasks: readonly IndirectTaskItem[];
};

/** 選択した業務を、診断マスターの表示順に並べる。診断マスターに無いIDは除く。 */
export function listSelectedProcesses(draft: InputDraft, candidates: readonly ProcessItem[]): readonly ProcessItem[] {
  return candidates.filter((process) => draft.selectedProcessIds.includes(process.id));
}

/** 業務の回答が完了しているか。価値創出は強みごとの質問、省力化は困りごとの有無を答えたとき完了とする。 */
export function isProcessAnswered(draft: InputDraft, process: ProcessItem): boolean {
  switch (process.diagnosisType) {
    case "labor_saving":
      return getTaskAnswer(draft.processAnswers, process.id).issue.status !== "unanswered";
    case "value_creation":
      return listEnteredStrengths(draft).every((strength) => {
        if (!findQuestion(draft.questions, process.id, strength)) return false;
        const answer = getStrengthAnswer(draft, process.id, strength);
        return answer.mode === "unknown" || answer.text.trim() !== "";
      });
    default:
      return assertNever(process.diagnosisType);
  }
}

/** 選択した業務すべてに回答したか。 */
export function areAllProcessesAnswered(draft: InputDraft, selected: readonly ProcessItem[]): boolean {
  return selected.every((process) => isProcessAnswered(draft, process));
}

/** 選択した価値創出のプロセスのID。 */
export function listValueCreationProcessIds(selected: readonly ProcessItem[]): readonly string[] {
  return selected.filter((process) => process.diagnosisType === "value_creation").map((process) => process.id);
}
