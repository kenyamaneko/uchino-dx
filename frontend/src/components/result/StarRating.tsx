import { CORENESS_MAX } from "../../constants/labels";
import { buildStars } from "../../domain/report";

/** コア度の表示。点数分を塗りつぶす。 */
export function StarRating(props: { readonly coreness: number }) {
  return (
    <span role="img" aria-label={`${CORENESS_MAX}点中${props.coreness}点`} className="stars">
      {buildStars(props.coreness).map((isFilled, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: コア度の表示は3つ固定で並び替えない
        <span key={index}>{isFilled ? "★" : "☆"}</span>
      ))}
    </span>
  );
}
