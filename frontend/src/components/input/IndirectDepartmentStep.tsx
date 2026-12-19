import type { IndirectTaskItem } from "@uchino-dx/api-contract";
import { getTaskAnswer, type InputDraft, type TaskAnswerDraft } from "../../domain/draft";
import { ChoiceCheckbox } from "./ChoiceCheckbox";
import { TaskAnswerFields } from "./TaskAnswerFields";

/** 間接部門の入力。行っている業務を選び、選んだ業務ごとに回答する。 */
export function IndirectDepartmentStep(props: {
  readonly draft: InputDraft;
  readonly tasks: readonly IndirectTaskItem[];
  readonly onToggleTask: (taskId: string, isChecked: boolean) => void;
  readonly onChangeAnswer: (taskId: string, update: (answer: TaskAnswerDraft) => TaskAnswerDraft) => void;
}) {
  const { draft } = props;
  const selected = props.tasks.filter((task) => draft.selectedIndirectTaskIds.includes(task.id));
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
        {selected.map((task) => (
          <section key={task.id} className="task-card" aria-label={`${task.name}の回答`}>
            <h3>{task.name}</h3>
            <p className="description">{`${task.category}／確認する内容：${task.checkContent}`}</p>
            <TaskAnswerFields
              idPrefix={`indirect-${task.id}`}
              name={task.name}
              answer={getTaskAnswer(draft.indirectTaskAnswers, task.id)}
              onChange={(update) => props.onChangeAnswer(task.id, update)}
            />
          </section>
        ))}
      </div>
    </>
  );
}
