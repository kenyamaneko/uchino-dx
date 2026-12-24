import { FREE_TEXT_MAX_LENGTH } from "@uchino-dx/api-contract";
import { FREE_TEXT_ROWS } from "../../constants/form";
import type { IssueDraft } from "../../domain/draft";
import { isIssueAnswered } from "../../domain/progress";

/** この業務で困っていることがあるかと、あるときの詳細の入力。 */
export function IssueField(props: {
  readonly idPrefix: string;
  readonly issue: IssueDraft;
  readonly onChange: (status: "yes" | "no") => void;
  readonly onChangeDetail: (detail: string) => void;
}) {
  const { idPrefix, issue } = props;
  const options = [
    { value: "yes", label: "ある" },
    { value: "no", label: "ない" },
  ] as const;
  return (
    <fieldset className="field-group" data-unanswered={!isIssueAnswered(issue)}>
      <legend>この業務で困っていることはありますか？</legend>
      <div className="inline-choices">
        {options.map((option) => (
          <label key={option.value} className="inline-choice">
            <input
              type="radio"
              name={`${idPrefix}-issue`}
              value={option.value}
              required
              checked={issue.status === option.value}
              onChange={() => props.onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
      {issue.status === "yes" ? (
        <div className="field">
          <label htmlFor={`${idPrefix}-issue-detail`}>どのようなことに困っていますか？</label>
          <textarea
            id={`${idPrefix}-issue-detail`}
            rows={FREE_TEXT_ROWS}
            maxLength={FREE_TEXT_MAX_LENGTH}
            value={issue.detail}
            onChange={(event) => props.onChangeDetail(event.target.value)}
          />
        </div>
      ) : null}
    </fieldset>
  );
}
