import type { TaskAnswerDraft } from "../../domain/draft";
import { setIssueStatus } from "../../domain/draft";
import { IssueField } from "./IssueField";
import { SystemizationField } from "./SystemizationField";
import { WorkloadFields } from "./WorkloadFields";

/** 省力化の業務と間接業務の入力。困りごと、システム化状況、担当者の人数と時間配分。 */
export function TaskAnswerFields(props: {
  readonly idPrefix: string;
  readonly name: string;
  readonly answer: TaskAnswerDraft;
  readonly onChange: (update: (answer: TaskAnswerDraft) => TaskAnswerDraft) => void;
}) {
  const { answer } = props;
  return (
    <>
      <IssueField
        idPrefix={props.idPrefix}
        issue={answer.issue}
        onChange={(status) => props.onChange((current) => setIssueStatus(current, status))}
        onChangeDetail={(detail) => props.onChange((current) => ({ ...current, issue: { ...current.issue, detail } }))}
      />
      <SystemizationField
        label={props.name}
        value={answer.systemization}
        onChange={(systemization) => props.onChange((current) => ({ ...current, systemization }))}
      />
      <WorkloadFields
        idPrefix={props.idPrefix}
        scope={props.name}
        workload={answer.workload}
        onChange={(workload) => props.onChange((current) => ({ ...current, workload }))}
      />
    </>
  );
}
