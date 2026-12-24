import { ISSUE_DEGREE_MAX } from "@uchino-dx/api-contract";
import { CORENESS_MAX } from "../../constants/labels";

const RATING_APPEARANCE = {
  strength: { label: "自社の強み", mark: "⭐", max: CORENESS_MAX },
  issue: { label: "困り度合い", mark: "⚠️", max: ISSUE_DEGREE_MAX },
} as const;

/** 自社の強みや困り度合いを絵文字で表す。 */
export function Rating(props: { readonly kind: keyof typeof RATING_APPEARANCE; readonly value: number }) {
  const { label, mark, max } = RATING_APPEARANCE[props.kind];
  const slots = Array.from({ length: max }, (_, index) => index + 1);
  return (
    <span role="img" aria-label={`${label}、${max}点中${props.value}点`} className="rating">
      {slots.map((slot) => (
        <span
          key={slot}
          aria-hidden="true"
          className={slot <= props.value ? "rating__mark" : "rating__mark rating__mark--empty"}
        >
          {slot <= props.value ? mark : "・"}
        </span>
      ))}
    </span>
  );
}
