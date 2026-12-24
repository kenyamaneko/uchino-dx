/** 利用上限に達しているか、確認中のときは押せない診断開始ボタン。 */
export function DiagnosisStartButton(props: {
  readonly onStart: () => void;
  readonly isStartable: boolean;
  readonly descriptionId?: string;
}) {
  return (
    <button
      type="button"
      className="button button--primary home-start-button"
      disabled={!props.isStartable}
      aria-describedby={props.descriptionId}
      onClick={props.onStart}
    >
      診断を始める <span aria-hidden="true">→</span>
    </button>
  );
}
