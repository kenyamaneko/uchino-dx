import type { GeneratedQuestion } from "@uchino-dx/api-contract";
import { type InputDraft, listEnteredStrengths } from "../domain/draft";
import { findMissingQuestionPairs, mergeGeneratedQuestions } from "../domain/questions";
import type { DiagnosisApi } from "../port/diagnosisApi";

/**
 * 選んだ価値創出のプロセスと入力した強みの組に、質問がそろうようにする。質問が無い組があるときだけ質問を生成する。
 * 生成のあとも質問が無い組があるときは、質問を足さず、その組を警告として記録する。
 */
export async function ensureQuestions(params: {
  readonly api: DiagnosisApi;
  readonly draft: InputDraft;
  readonly valueCreationProcessIds: readonly string[];
}): Promise<readonly GeneratedQuestion[]> {
  const { api, draft, valueCreationProcessIds } = params;
  if (valueCreationProcessIds.length === 0) return draft.questions;
  const missing = findMissingQuestionPairs(draft.questions, listEnteredStrengths(draft), valueCreationProcessIds);
  if (missing.length === 0) return draft.questions;
  const generated = await api.generateQuestions(draft, valueCreationProcessIds);
  // 回答を保つため、すでにある質問は残す。
  const questions = mergeGeneratedQuestions(draft.questions, generated);
  const unavailablePairs = findMissingQuestionPairs(questions, listEnteredStrengths(draft), valueCreationProcessIds);
  if (unavailablePairs.length > 0) console.warn("質問を作れなかった固有プロセスと強みの組がある", { unavailablePairs });
  return questions;
}
