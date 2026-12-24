import {
  type IndirectTaskItem,
  type ProcessItem,
  WORKLOAD_DEGREE_MAX,
  WORKLOAD_DEGREE_STEP,
} from "@uchino-dx/api-contract";
import { type CSSProperties, useId } from "react";
import { getTaskAnswer, type InputDraft, type TaskAnswerDraft } from "../../domain/draft";

function WorkloadBar(props: {
  readonly name: string;
  readonly degree: number;
  readonly onChange: (degree: number) => void;
}) {
  const id = useId();
  return (
    <div className="workload-comparison__row">
      <label htmlFor={id}>{props.name}</label>
      <input
        id={id}
        type="range"
        min={0}
        max={WORKLOAD_DEGREE_MAX}
        step={WORKLOAD_DEGREE_STEP}
        value={props.degree}
        aria-valuetext={`負担の度合い ${props.degree}`}
        style={{ "--workload-fill": `${(props.degree / WORKLOAD_DEGREE_MAX) * 100}%` } as CSSProperties}
        onChange={(event) => props.onChange(Number(event.target.value))}
      />
    </div>
  );
}

/** 選んだ間接業務と省力化の固有プロセスの、相対的な人手・時間の負担の入力。 */
export function WorkloadComparison(props: {
  readonly draft: InputDraft;
  readonly processes: readonly ProcessItem[];
  readonly indirectTasks: readonly IndirectTaskItem[];
  readonly onChangeProcessAnswer: (processId: string, update: (answer: TaskAnswerDraft) => TaskAnswerDraft) => void;
  readonly onChangeIndirectAnswer: (taskId: string, update: (answer: TaskAnswerDraft) => TaskAnswerDraft) => void;
}) {
  const processes = props.processes.filter((process) => process.diagnosisType === "labor_saving");
  const { indirectTasks, draft } = props;
  const headingId = useId();
  if (processes.length === 0 && indirectTasks.length === 0) {
    return <p className="description">人手・時間を比較する業務はありません。</p>;
  }
  return (
    <section className="workload-comparison" aria-labelledby={headingId}>
      <h3 id={headingId}>業務にかかる人手・時間</h3>
      <p className="description">
        1か月あたり、各業務にどれくらい人手や時間がかかっているかを、棒の長さで表してください。
      </p>
      <div className="workload-comparison__chart">
        <div className="workload-comparison__axis" aria-hidden="true">
          <span>負担が小さい</span>
          <span>負担が大きい</span>
        </div>
        {indirectTasks.length > 0 ? (
          <div className="workload-comparison__group">
            <h4>間接部門</h4>
            {indirectTasks.map((task) => (
              <WorkloadBar
                key={task.id}
                name={task.name}
                degree={getTaskAnswer(draft.indirectTaskAnswers, task.id).workloadDegree}
                onChange={(workloadDegree) =>
                  props.onChangeIndirectAnswer(task.id, (current) => ({ ...current, workloadDegree }))
                }
              />
            ))}
          </div>
        ) : null}
        {processes.length > 0 ? (
          <div className="workload-comparison__group">
            <h4>業務部門（定常業務系）</h4>
            {processes.map((process) => (
              <WorkloadBar
                key={process.id}
                name={process.name}
                degree={getTaskAnswer(draft.processAnswers, process.id).workloadDegree}
                onChange={(workloadDegree) =>
                  props.onChangeProcessAnswer(process.id, (current) => ({ ...current, workloadDegree }))
                }
              />
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
