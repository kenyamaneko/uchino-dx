import type { DailyAiOperationLimits } from "../domain/dailyLimit";
import { DailyLimitReachedError } from "../domain/errors";
import { toUsageDay } from "../domain/usageDay";
import type { AiUsageCounter } from "../port/aiUsageCounter";
import type { Clock } from "../port/clock";

/** AI を呼ぶ操作を1回数える。AI を呼ぶ前に呼び、上限に達しているときは DailyLimitReachedError にして、AI を呼ばせない。 */
export type ConsumeAiOperation = (clientAddress: string) => Promise<void>;

type AiOperationLimiterDependencies = {
  readonly usageCounter: AiUsageCounter;
  readonly clock: Clock;
  readonly dailyLimits: DailyAiOperationLimits;
};

/** 日本時間の日付ごとの回数の上限を、操作の前に確かめる処理を組み立てる。 */
export function createConsumeAiOperation(dependencies: AiOperationLimiterDependencies): ConsumeAiOperation {
  return async (clientAddress) => {
    const day = toUsageDay(dependencies.clock.getCurrentTime());
    const decision = await dependencies.usageCounter.consumeAiOperation(day, clientAddress, dependencies.dailyLimits);
    if (!decision.isAllowed) throw new DailyLimitReachedError(decision.reachedScope);
  };
}
