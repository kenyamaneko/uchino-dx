import type { ValueCreationProcessAnswer } from "./diagnosisAnswers";
import { AiOutputInvalidError } from "./errors";

export const CORENESS_MIN = 0;

export const CORENESS_MAX = 3;

export const OFFENSE_INVESTMENT_MIN_CORENESS = 2;

/** 固有プロセスのコア度。 */
export type ProcessCoreness = {
  readonly processId: string;
  readonly coreness: number;
};

/** すべての回答が「わからない・特になし」の固有プロセスは、AI に渡さず0点にする。回答が無い固有プロセスも、根拠が無いため同じ扱いにする。 */
export function isAllUnknown(process: ValueCreationProcessAnswer): boolean {
  return process.answers.every((answer) => answer.answer.kind === "unknown");
}

/**
 * AI の採点結果が、採点をリクエストした固有プロセスを1件ずつ過不足なく含み、点数がコア度の最小点から最大点までの整数であることを確かめる。
 * 合わないときは AiOutputInvalidError になる。採点結果の並び（AI がコア度の高い順に並べた順）は、そのまま返す。
 */
export function verifyCorenessScores(
  requestedProcessIds: readonly string[],
  scores: readonly ProcessCoreness[],
): ProcessCoreness[] {
  const requested = new Set(requestedProcessIds);
  const scored = new Set<string>();
  for (const score of scores) {
    if (!requested.has(score.processId)) {
      throw new AiOutputInvalidError(`採点結果に、採点をリクエストしていないプロセスIDがある: ${score.processId}`);
    }
    if (scored.has(score.processId)) {
      throw new AiOutputInvalidError(`採点結果に、同じプロセスIDが重複している: ${score.processId}`);
    }
    if (!Number.isInteger(score.coreness) || score.coreness < CORENESS_MIN || score.coreness > CORENESS_MAX) {
      throw new AiOutputInvalidError(
        `コア度が${CORENESS_MIN}から${CORENESS_MAX}の整数ではない: ${score.processId} ${score.coreness}`,
      );
    }
    scored.add(score.processId);
  }
  const missing = requestedProcessIds.filter((processId) => !scored.has(processId));
  if (missing.length > 0) {
    throw new AiOutputInvalidError(`採点結果に、採点をリクエストしたプロセスIDが無い: ${missing.join(", ")}`);
  }
  return [...scores];
}
