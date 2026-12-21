import type { ReactNode } from "react";
import type { ResourceState } from "../../hooks/useAsyncResource";
import { describeFailure } from "./describeFailure";
import { StatusMessage } from "./StatusMessage";

/** 読み込み中の表示と、失敗したときの再読み込みを出し、読み込めたときだけ中身を出す。 */
export function ResourceGate<T>(props: {
  readonly state: ResourceState<T>;
  readonly label: string;
  readonly onRetry: () => void;
  readonly children: (data: T) => ReactNode;
}) {
  const { state } = props;
  if (state.status === "idle") return null;
  if (state.status === "loading") return <StatusMessage>{`${props.label}を読み込み中です`}</StatusMessage>;
  if (state.status === "failed") {
    return (
      <div className="load-failure">
        <StatusMessage tone="error">{`${props.label}を読み込めませんでした。${describeFailure(state.error)}`}</StatusMessage>
        <button type="button" className="button button--secondary" onClick={props.onRetry}>
          {`${props.label}を読み込み直す`}
        </button>
      </div>
    );
  }
  return <>{props.children(state.data)}</>;
}
