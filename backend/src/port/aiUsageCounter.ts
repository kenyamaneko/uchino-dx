import type { DailyLimitScope } from "../domain/errors";

/** 1日あたりの、AI を呼ぶ操作の回数の上限。 */
export type DailyAiOperationLimits = {
  readonly total: number;
  readonly perClient: number;
};

/** 操作の回数を数えた結果。上限に達したときは、どの範囲の上限かを持つ。 */
export type AiUsageDecision =
  | { readonly isAllowed: true }
  | { readonly isAllowed: false; readonly reachedScope: DailyLimitScope };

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
