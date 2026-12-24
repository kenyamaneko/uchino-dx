import { SYSTEMIZATION_SCORE_MAX } from "../../constants/labels";

/** システム化状況を点数と横棒で表す。 */
export function SystemizationScore(props: { readonly score: number }) {
  return (
    <div className="score-display">
      <strong className="score">{props.score}</strong>
      <span className="score-meter" aria-hidden="true">
        <span style={{ width: `${(props.score / SYSTEMIZATION_SCORE_MAX) * 100}%` }} />
      </span>
    </div>
  );
}
