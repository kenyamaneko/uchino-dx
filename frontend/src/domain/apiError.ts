import type { ApiErrorCode } from "@uchino-dx/api-contract";

/** API 呼び出しの失敗の種別。通信自体の失敗は network_failed。 */
export type ApiFailureKind = ApiErrorCode | "network_failed";

/** API 呼び出しの失敗。 */
export class ApiRequestError extends Error {
  readonly code: ApiFailureKind;

  constructor(code: ApiFailureKind, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "ApiRequestError";
    this.code = code;
  }
}
