import type { AiUsageDecision, DailyAiOperationLimits } from "../domain/dailyLimit";

/**
 * AI を呼ぶ操作（質問生成・診断送信・プロセスのつながりの読み取り）の1日あたりの回数を、全体と接続元ごとに数える。
 * 接続元は鍵付きのハッシュにして扱う。前の日以前の件数は残し、その日の件数には数えない。
 */
export interface AiUsageCounter {
  /**
   * 操作を1回数え、数えた後も上限を超えないときだけ許可する。上限に達しているときは数えない。
   * @param day 日付（日本時間、YYYY-MM-DD）。
   */
  consumeAiOperation(day: string, clientAddress: string, limits: DailyAiOperationLimits): Promise<AiUsageDecision>;
}

/** AI を呼ぶ操作を、回数を増やさずに、いま1回行えるかを確かめる。 */
export interface AiUsageLimitChecker {
  /**
   * 操作を1回行えるかを、数えずに確かめる。判定は、AiUsageCounter が操作を数えるときと同じ。
   * @param day 日付（日本時間、YYYY-MM-DD）。
   */
  checkAiOperationLimit(day: string, clientAddress: string, limits: DailyAiOperationLimits): Promise<AiUsageDecision>;
}
