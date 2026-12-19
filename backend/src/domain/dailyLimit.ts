import type { DailyLimitScope } from "./errors";

/** 1日あたりの、AI を呼ぶ操作の回数の上限(利用上限)。全体と接続元ごとに持つ。 */
export type DailyAiOperationLimits = {
  readonly total: number;
  readonly perClient: number;
};

/** その日に、ここまで数えた AI を呼ぶ操作の回数。全体と、判定する接続元の分を持つ。 */
export type DailyAiOperationUsage = {
  readonly total: number;
  readonly perClient: number;
};

/** 利用上限の判定の結果。上限に達しているときは、どの範囲の上限かを持つ。 */
export type AiUsageDecision =
  | { readonly isAllowed: true }
  | { readonly isAllowed: false; readonly reachedScope: DailyLimitScope };

/**
 * AI を呼ぶ操作を、いま1回行えるかを判定する。回数が上限以上の範囲があるときは許可しない。
 * 全体と接続元ごとの両方に達しているときは、全体を返す。
 */
export function judgeDailyLimit(usage: DailyAiOperationUsage, limits: DailyAiOperationLimits): AiUsageDecision {
  if (usage.total >= limits.total) return { isAllowed: false, reachedScope: "total" };
  if (usage.perClient >= limits.perClient) return { isAllowed: false, reachedScope: "client" };
  return { isAllowed: true };
}
