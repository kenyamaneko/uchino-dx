import type { ApiErrorCode } from "./errors";

/** 利用上限に達したときのエラーコード。全体の利用上限は global_daily_limit_reached、接続元ごとの利用上限は client_daily_limit_reached。 */
export type DailyLimitReachedCode = Extract<ApiErrorCode, "global_daily_limit_reached" | "client_daily_limit_reached">;

/**
 * 利用上限の確認 API の応答。AI を呼ぶ操作を、いま1回行えるかを返し、操作の回数は増やさない。
 * hasReachedDailyLimit が true のとき、全体と接続元ごとのどちらの利用上限かを code で示し、message は利用者に次の行動を伝える文で、そのまま画面に表示できる。
 * 全体と接続元ごとの両方に達しているときは、全体の code を返す。
 */
export type DailyLimitStatusResponse =
  | { readonly hasReachedDailyLimit: false }
  | {
      readonly hasReachedDailyLimit: true;
      readonly code: DailyLimitReachedCode;
      readonly message: string;
    };
