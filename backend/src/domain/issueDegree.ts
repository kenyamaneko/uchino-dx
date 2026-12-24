import { AiOutputInvalidError } from "./errors";

export const ISSUE_DEGREE_MAX = 3;

/** 困り度合い。困りごとがないとき0、あるとき1から3。 */
export type IssueDegree = 0 | 1 | 2 | 3;

/** AI による困り度合いの採点結果。 */
export type IssueDegreeScore = {
  readonly targetId: string;
  readonly issueDegree: number;
};

/** AI の採点結果が、依頼した業務を過不足なく1件ずつ含むことと、困り度合いが1から3の整数であることを確かめる。 */
export function verifyIssueDegrees(
  requestedTargetIds: readonly string[],
  scores: readonly IssueDegreeScore[],
): Map<string, IssueDegree> {
  const requested = new Set(requestedTargetIds);
  const result = new Map<string, IssueDegree>();
  for (const { targetId, issueDegree } of scores) {
    if (!requested.has(targetId) || result.has(targetId)) {
      throw new AiOutputInvalidError("困り度合いの採点対象が不正");
    }
    if (issueDegree !== 1 && issueDegree !== 2 && issueDegree !== 3) {
      throw new AiOutputInvalidError(`困り度合いが1から3の整数ではない: ${targetId}`);
    }
    result.set(targetId, issueDegree);
  }
  if (requestedTargetIds.some((targetId) => !result.has(targetId))) {
    throw new AiOutputInvalidError("困り度合いの採点結果が不足している");
  }
  return result;
}
