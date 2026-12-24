import {
  API_ERROR_STATUS,
  type ApiErrorCode,
  type ApiErrorResponse,
  type DailyLimitReachedCode,
  type InvalidField,
} from "@uchino-dx/api-contract";
import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { DailyLimitScope } from "../domain/errors";

/** リクエストの形や値が誤っているときのエラー。 */
export class InvalidRequestError extends Error {
  constructor(readonly fields: readonly InvalidField[]) {
    super(`リクエストが不正: ${fields.map((field) => `${field.path} ${field.message}`).join(", ")}`);
    this.name = "InvalidRequestError";
  }
}

export const ERROR_MESSAGES = {
  invalid_request: "入力内容に誤りがあります。入力を確認して、もう一度お試しください",
  business_not_found: "指定した業種の小分類が見つかりません。事業概要で小分類を選び直してください",
  payload_too_large: "送信する内容が大きすぎます。入力内容を見直して、もう一度お試しください",
  global_daily_limit_reached: "本日の診断の受付は上限に達しました。明日以降にお試しください",
  client_daily_limit_reached: "この環境からの本日の利用回数が上限に達しました。明日以降にお試しください",
  ai_unavailable: "AIによる処理に失敗しました。入力内容は残っています。時間をおいて、もう一度お試しください",
  ai_output_invalid: "AIの回答を確認できませんでした。入力内容は残っています。もう一度お試しください",
  internal_error: "処理に失敗しました。時間をおいて、もう一度お試しください",
} as const satisfies Record<ApiErrorCode, string>;

/** 利用上限の範囲を、エラーコードにする。 */
export function toDailyLimitReachedCode(scope: DailyLimitScope): DailyLimitReachedCode {
  return scope === "total" ? "global_daily_limit_reached" : "client_daily_limit_reached";
}

/** エラー応答を返す。 */
export function respondWithError(
  c: Context,
  code: ApiErrorCode,
  options: { readonly message?: string; readonly fields?: readonly InvalidField[] } = {},
): Response {
  const body: ApiErrorResponse = {
    error: {
      code,
      message: options.message ?? ERROR_MESSAGES[code],
      ...(options.fields === undefined ? {} : { fields: options.fields }),
    },
  };
  return c.json(body, API_ERROR_STATUS[code] as ContentfulStatusCode);
}
