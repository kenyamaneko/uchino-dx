import { PERCENT_TOTAL } from "@uchino-dx/api-contract";
import type { WorkloadDraft } from "../../domain/workload";

/** 専任人数・兼任人数と時間配分の入力。 */
export function WorkloadFields(props: {
  readonly idPrefix: string;
  readonly scope: string;
  readonly workload: WorkloadDraft;
  readonly onChange: (workload: WorkloadDraft) => void;
}) {
  const { idPrefix, workload } = props;
  const fields = [
    { key: "dedicated", label: "専任の担当者（人）", max: undefined },
    { key: "concurrent", label: "兼任の担当者（人）", max: undefined },
    { key: "concurrentTimeShare", label: "兼任者がこの業務に使う割合（%）", max: PERCENT_TOTAL },
  ] as const;
  return (
    <fieldset className="field-group workload">
      <legend>{`${props.scope}の担当者の人数と時間配分`}</legend>
      <p className="hint">直近1カ月を基準に、兼任者の割合は1人あたりの平均を入力してください。</p>
      <div className="workload__fields">
        {fields.map((field) => (
          <div key={field.key} className="field">
            <label htmlFor={`${idPrefix}-${field.key}`}>{field.label}</label>
            <input
              id={`${idPrefix}-${field.key}`}
              type="number"
              min={0}
              max={field.max}
              step={1}
              value={workload[field.key]}
              onChange={(event) => props.onChange({ ...workload, [field.key]: event.target.value })}
            />
          </div>
        ))}
      </div>
    </fieldset>
  );
}
