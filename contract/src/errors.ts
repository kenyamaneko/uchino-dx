export const API_ERROR_CODES = [
  "invalid_request",
  "business_not_found",
  "payload_too_large",
  "global_daily_limit_reached",
  "client_daily_limit_reached",
  "ai_unavailable",
  "ai_output_invalid",
  "internal_error",
] as const;

/** エラー応答のコードの型。 */
export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export const API_ERROR_STATUS = {
  invalid_request: 400,
  business_not_found: 404,
  payload_too_large: 413,
  global_daily_limit_reached: 429,
  client_daily_limit_reached: 429,
  ai_unavailable: 503,
  ai_output_invalid: 502,
  internal_error: 500,
} as const satisfies Record<ApiErrorCode, number>;

/** 入力の誤りがある項目。path はリクエスト本文の項目の位置を `.` でつないだもの（例: `strengths.0`）。 */
export type InvalidField = {
  readonly path: string;
  readonly message: string;
};

/** エラー応答。message は利用者に次の行動を伝える文で、そのまま画面に表示できる。fields は invalid_request のときだけ付く。 */
export type ApiErrorResponse = {
  readonly error: {
    readonly code: ApiErrorCode;
    readonly message: string;
    readonly fields?: readonly InvalidField[];
  };
};
