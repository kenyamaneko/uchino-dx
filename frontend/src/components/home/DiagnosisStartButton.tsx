import type { DailyLimitStatusResponse } from "@uchino-dx/api-contract";
import { type ResourceState, useAsyncResource } from "../../hooks/useAsyncResource";
import { useDependencies } from "../../state/dependencies";
import { assertNever } from "../../utils/assertNever";
import { StatusMessage } from "../common/StatusMessage";

const CHECKING_MESSAGE = "診断の受付状況を確認しています。";
const CHECK_FAILED_MESSAGE =
  "診断の受付状況を確認できませんでした。診断は始められますが、本日の受付が上限に達しているときは、診断の途中で止まることがあります。";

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

/**
 * ホーム画面の、診断を始めるボタン。AI を呼ぶ操作の回数の上限に達しているあいだと、受付状況を確認しているあいだは押せない。
 * 受付状況を確認できなかったときは、上限に達しているか分からないため、押せるままにして案内を出す。
 */
export function DiagnosisStartButton(props: { readonly onStart: () => void }) {
  const { api } = useDependencies();
  const { state } = useAsyncResource("daily-limit-status", () => api.getDailyLimitStatus());
  const availability = describeStartAvailability(state);
  return (
    <>
      {availability.notice ? (
        <StatusMessage tone={availability.notice.tone}>{availability.notice.message}</StatusMessage>
      ) : null}
      <button
        type="button"
        className="button button--primary"
        disabled={!availability.isStartable}
        onClick={props.onStart}
      >
        診断を始める
      </button>
    </>
  );
}
