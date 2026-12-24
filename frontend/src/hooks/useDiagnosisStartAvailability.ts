import type { DailyLimitStatusResponse } from "@uchino-dx/api-contract";
import { useDependencies } from "../state/dependencies";
import { assertNever } from "../utils/assertNever";
import { type ResourceState, useAsyncResource } from "./useAsyncResource";

const CHECKING_MESSAGE = "本日の利用上限を確認しています。";
const CHECK_FAILED_MESSAGE =
  "本日の利用上限を確認できませんでした。診断は始められますが、本日の受付が上限に達しているときは、診断の途中で止まることがあります。";

type StartAvailability = {
  readonly isStartable: boolean;
  readonly notice: { readonly message: string; readonly tone: "error" | "info" } | null;
};

function describeStartAvailability(state: ResourceState<DailyLimitStatusResponse>): StartAvailability {
  switch (state.status) {
    case "idle":
    case "loading":
      return { isStartable: false, notice: { message: CHECKING_MESSAGE, tone: "info" } };
    case "failed":
      return { isStartable: true, notice: { message: CHECK_FAILED_MESSAGE, tone: "info" } };
    case "loaded":
      return state.data.hasReachedDailyLimit
        ? { isStartable: false, notice: { message: state.data.message, tone: "error" } }
        : { isStartable: true, notice: null };
    default:
      return assertNever(state);
  }
}

/** ホーム画面で診断を始められるかを、利用上限の確認結果から決める。 */
export function useDiagnosisStartAvailability(): StartAvailability {
  const { api } = useDependencies();
  const { state } = useAsyncResource("daily-limit-status", () => api.getDailyLimitStatus());
  return describeStartAvailability(state);
}
