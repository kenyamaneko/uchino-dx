import { MESSAGES } from "../../constants/messages";
import { ApiRequestError } from "../../domain/apiError";
import { assertNever } from "../../utils/assertNever";

const INPUT_KEPT_MESSAGE = "入力内容は保持しています";

/** 失敗を、利用者に次の行動が伝わる文にする。 */
export function describeFailure(error: unknown): string {
  if (!(error instanceof ApiRequestError)) return MESSAGES.unexpectedFailed;
  switch (error.code) {
    case "network_failed":
      return MESSAGES.networkFailed;
    case "global_daily_limit_reached":
    case "client_daily_limit_reached":
    case "invalid_request":
    case "business_not_found":
    case "payload_too_large":
    case "ai_unavailable":
    case "ai_output_invalid":
    case "internal_error":
      return error.message;
    default:
      return assertNever(error.code);
  }
}

/** 処理が進まなかった失敗を、入力内容を保持していることを添えた文にする。 */
export function describeProgressFailure(error: unknown): string {
  const message = describeFailure(error);
  // サーバーのエラー応答の文は、やり直しの案内を含むため、そのまま出す。
  const isServerAnswer = error instanceof ApiRequestError && error.code !== "network_failed";
  return isServerAnswer ? message : `${message}。${INPUT_KEPT_MESSAGE}`;
}
