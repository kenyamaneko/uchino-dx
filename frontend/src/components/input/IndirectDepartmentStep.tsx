import type { IndirectTaskItem } from "@uchino-dx/api-contract";
import { getTaskAnswer, type InputDraft, type TaskAnswerDraft } from "../../domain/draft";
import { AnswerSection } from "./AnswerSection";
import { ChoiceCheckbox } from "./ChoiceCheckbox";
import { TaskAnswerFields } from "./TaskAnswerFields";

/** 間接部門の入力。行っている業務を選び、選んだ業務ごとに回答する。 */
export function IndirectDepartmentStep(props: {
  readonly draft: InputDraft;
  readonly tasks: readonly IndirectTaskItem[];
  readonly selected: readonly IndirectTaskItem[];
  readonly unanswered: ReadonlySet<string>;
  readonly onToggleTask: (taskId: string, isChecked: boolean) => void;
  readonly onChangeAnswer: (taskId: string, update: (answer: TaskAnswerDraft) => TaskAnswerDraft) => void;
}) {
  const { draft } = props;
  return (
    <>
      <div className="choice-grid">
        {props.tasks.map((task) => (
          <ChoiceCheckbox
            key={task.id}
            label={task.name}
            checked={draft.selectedIndirectTaskIds.includes(task.id)}
            onChange={(isChecked) => props.onToggleTask(task.id, isChecked)}
          />
        ))}
      </div>
      <div className="task-list">
        {props.selected.map((task) => (
          <AnswerSection key={task.id} task={task} answered={!props.unanswered.has(task.id)}>
            <p className="description">該当する業務：{task.checkContent}など</p>
            <TaskAnswerFields
              idPrefix={`indirect-${task.id}`}
              name={task.name}
              answer={getTaskAnswer(draft.indirectTaskAnswers, task.id)}
              onChange={(update) => props.onChangeAnswer(task.id, update)}
            />
          </AnswerSection>
        ))}
      </div>
    </>
  );
}
