/** 指定されたビジネスが見つからない、または削除されているときのエラー。 */
export class BusinessNotFoundError extends Error {
  constructor(readonly businessId: string) {
    super(`ビジネスが見つからない: ${businessId}`);
    this.name = "BusinessNotFoundError";
  }
}

/** 診断の入力が、診断マスターと合わないときのエラー（登録にないプロセスID、選べない形態など）。 */
export class InvalidDiagnosisRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidDiagnosisRequestError";
  }
}

/** AI を呼び出せなかった、または AI が応答しなかったときのエラー。 */
export class AiUnavailableError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "AiUnavailableError";
  }
}

/** AI の出力が、期待する形や診断マスターの内容と合わないときのエラー。 */
export class AiOutputInvalidError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "AiOutputInvalidError";
  }
}

/** AI を呼ぶ操作の回数の上限の範囲。全体は total、接続元ごとは client。 */
export type DailyLimitScope = "total" | "client";

/** 1日あたりの AI を呼ぶ操作の回数の上限に達したときのエラー。 */
export class DailyLimitReachedError extends Error {
  constructor(readonly scope: DailyLimitScope) {
    super(`1日あたりの操作回数の上限に達した: ${scope}`);
    this.name = "DailyLimitReachedError";
  }
}
