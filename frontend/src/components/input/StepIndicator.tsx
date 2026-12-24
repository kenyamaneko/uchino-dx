import { INPUT_STEP_NAMES } from "../../constants/labels";
import type { InputStep } from "../../domain/draft";

/** 入力の進み具合。現在のステップを示す。 */
export function StepIndicator(props: { readonly step: InputStep }) {
  return (
    <ol className="steps" aria-label="入力の進み具合">
      {INPUT_STEP_NAMES.map((name, index) => (
        <li key={name} className="steps__item" aria-current={index === props.step ? "step" : undefined}>
          <span className="steps__number">STEP{index + 1}</span>
          {name}
        </li>
      ))}
    </ol>
  );
}
