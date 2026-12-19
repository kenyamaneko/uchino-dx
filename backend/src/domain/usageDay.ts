export const USAGE_TIME_ZONE = "Asia/Tokyo";

// スウェーデンの日付の表記が YYYY-MM-DD の形式になるため、その書式で日付を作る。
const DAY_FORMAT = new Intl.DateTimeFormat("sv-SE", { timeZone: USAGE_TIME_ZONE });

/** 時刻を、回数を数える日付（日本時間の YYYY-MM-DD）にする。 */
export function toUsageDay(instant: Date): string {
  return DAY_FORMAT.format(instant);
}
