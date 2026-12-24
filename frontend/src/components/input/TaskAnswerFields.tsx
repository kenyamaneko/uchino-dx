import type { TaskAnswerDraft } from "../../domain/draft";
import { setIssueStatus } from "../../domain/draft";
import { IssueField } from "./IssueField";
import { SystemizationField } from "./SystemizationField";

/** 省力化の業務と間接業務の入力。困りごととシステム化状況。 */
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
    </>
  );
}
