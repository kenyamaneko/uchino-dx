import type { DailyLimitStatusResponse } from "@uchino-dx/api-contract";

/** 全体の利用上限に達しているときの、利用上限の確認の応答。 */
export const globalDailyLimitReachedFixture: DailyLimitStatusResponse = {
  hasReachedDailyLimit: true,
  code: "global_daily_limit_reached",
  message: "本日の診断の受付は上限に達しました。明日以降にお試しください",
};

/** 利用上限の確認に失敗したときの、エラー応答の本文。 */
export const dailyLimitStatusFailureFixture = {
  error: {
    code: "internal_error",
    message: "診断に必要な情報を取得できませんでした。時間をおいて再度お試しください",
  },
} as const;
