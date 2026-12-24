import type { ReactNode } from "react";
import { INPUT_STEP_NAMES } from "../../constants/labels";
import type { InputStep } from "../../domain/draft";

/** 業務名と回答状況を回答欄の見出しに表示する。 */
export function AnswerSection(props: {
  readonly task: { readonly id: string; readonly name: string };
  readonly answered: boolean;
  readonly children: ReactNode;
}) {
  const { task, answered } = props;
  return (
    <section id={`answer-${task.id}`} className="task-card" aria-label={`${task.name}の回答`}>
      <div className="task-card__header">
        <h3>{task.name}</h3>
        <span className="task-card__status" data-complete={answered}>
          <span aria-hidden="true">{answered ? "✓" : "○"}</span> {answered ? "回答済み" : "未回答"}
        </span>
      </div>
      {props.children}
    </section>
  );
}

/** 現在の部門で選んだ業務の回答状況を画面下部に表示する。 */
export function AnswerProgress(props: {
  readonly step: InputStep;
  readonly total: number;
  readonly completed: number;
}) {
  const { step, total, completed } = props;
  return (
    <div className="answer-progress">
      <div className="answer-progress__inner">
        <div className="answer-progress__step">
          <span>STEP{step + 1}</span> {INPUT_STEP_NAMES[step]}
        </div>
        <progress
          className="answer-progress__bar"
          value={completed}
          max={Math.max(total, 1)}
          aria-label="回答の進み具合"
        />
        <span className="answer-progress__count" aria-live="polite">
          {completed}/{total} 回答済み
        </span>
      </div>
    </div>
  );
}
