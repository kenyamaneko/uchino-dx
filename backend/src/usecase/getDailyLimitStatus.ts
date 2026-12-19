import type { DailyAiOperationLimits } from "../domain/dailyLimit";
import type { DailyLimitScope } from "../domain/errors";
import { toUsageDay } from "../domain/usageDay";
import type { AiUsageLimitChecker } from "../port/aiUsageCounter";
import type { Clock } from "../port/clock";

/** 利用上限の確認の結果。上限に達しているときは、どの範囲の上限かを持つ。 */
export type DailyLimitStatus =
  | { readonly hasReachedDailyLimit: false }
  | { readonly hasReachedDailyLimit: true; readonly scope: DailyLimitScope };

/** AI を呼ぶ操作を、いま1回行えるかを、回数を増やさずに確かめる。上限に達している範囲は、全体を先に返す。 */
export type GetDailyLimitStatus = (clientAddress: string) => Promise<DailyLimitStatus>;

type GetDailyLimitStatusDependencies = {
  readonly usageLimitChecker: AiUsageLimitChecker;
  readonly clock: Clock;
  readonly dailyLimits: DailyAiOperationLimits;
};

/** 日本時間の日付ごとの回数の上限に達しているかを確かめる処理を組み立てる。 */
export function createGetDailyLimitStatus(dependencies: GetDailyLimitStatusDependencies): GetDailyLimitStatus {
  return async (clientAddress) => {
    const day = toUsageDay(dependencies.clock.getCurrentTime());
    const decision = await dependencies.usageLimitChecker.checkAiOperationLimit(
      day,
      clientAddress,
      dependencies.dailyLimits,
    );
    return decision.isAllowed
      ? { hasReachedDailyLimit: false }
      : { hasReachedDailyLimit: true, scope: decision.reachedScope };
  };
}
