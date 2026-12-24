import {
  type BusinessChoicesResponse,
  type DiagnosisInputResponse,
  FREE_TEXT_MAX_LENGTH,
  type ProcessItem,
} from "@uchino-dx/api-contract";
import { useMemo, useState } from "react";
import { FORM_GROUP_LABELS } from "../../constants/labels";
import {
  buildIndustryOptions,
  filterBusinessOptions,
  listCandidateProcesses,
  listNeededFormGroups,
  listNeededForms,
} from "../../domain/candidates";
import type { InputDraft } from "../../domain/draft";
import type { ResourceState } from "../../hooks/useAsyncResource";
import { ResourceGate } from "../common/ResourceGate";
import { StatusMessage } from "../common/StatusMessage";
import { ChoiceCheckbox } from "./ChoiceCheckbox";

/** 事業概要のステップで表示するバリデーションエラー。 */
export type OverviewErrors = {
  readonly business: string;
  readonly forms: string;
  readonly strength: string;
};

/** 形態を選ぶまで業務の候補を出せないときの案内。 */
function buildFormPromptMessage(formGroupLabel: string): string {
  return `${formGroupLabel}を選ぶと、行っている業務の候補が表示されます。`;
}

const UNSPECIFIED_INDUSTRY_LABEL = "指定なし（全業種）";
const BUSINESS_PLACEHOLDER = "小分類を選択";
const NO_MATCH_PLACEHOLDER = "一致する候補がありません";

function ProcessChoices(props: {
  readonly candidates: readonly ProcessItem[];
  readonly input: DiagnosisInputResponse;
  readonly selectedProcessIds: readonly string[];
  readonly isDisabled: boolean;
  readonly onToggle: (processId: string, isChecked: boolean) => void;
}) {
  const stages = props.input.stages.filter((stage) => props.candidates.some((process) => process.stageId === stage.id));
  return (
    <fieldset className="field-group field-group--divided" aria-labelledby="performed-processes-heading">
      <div>
        <h3 id="performed-processes-heading">貴社で行なっている業務</h3>
        <p className="description">貴社で行っている業務を全て選択してください</p>
      </div>
      {stages.map((stage) => (
        <div key={stage.id}>
          <p className="stage-name">{stage.name}</p>
          <div className="choice-grid">
            {props.candidates
              .filter((process) => process.stageId === stage.id)
              .map((process) => (
                <ChoiceCheckbox
                  key={process.id}
                  label={process.name}
                  checked={props.selectedProcessIds.includes(process.id)}
                  isDisabled={props.isDisabled}
                  onChange={(isChecked) => props.onToggle(process.id, isChecked)}
                />
              ))}
          </div>
        </div>
      ))}
    </fieldset>
  );
}

/** 事業概要の入力。業種、強み、形態、事業部門の業務を選ぶ。isDisabled が true のあいだは、すべての入力欄を操作できない。 */
export function BusinessOverviewStep(props: {
  readonly draft: InputDraft;
  readonly choices: BusinessChoicesResponse;
  readonly diagnosisInput: ResourceState<DiagnosisInputResponse>;
  readonly errors: OverviewErrors;
  readonly notice: string;
  readonly isDisabled: boolean;
  readonly onReloadDiagnosisInput: () => void;
  readonly onChangeIndustry: (industryId: string) => void;
  readonly onSelectBusiness: (businessId: string) => void;
  readonly onChangeStrength: (index: number, value: string) => void;
  readonly onToggleForm: (formId: string, isChecked: boolean) => void;
  readonly onToggleProcess: (processId: string, isChecked: boolean) => void;
}) {
  const { draft, choices } = props;
  const [query, setQuery] = useState("");
  const industryOptions = useMemo(() => buildIndustryOptions(choices.industries), [choices.industries]);
  const businessOptions = useMemo(
    () =>
      filterBusinessOptions({
        businesses: choices.businesses,
        industries: choices.industries,
        industryId: draft.industryId,
        query,
      }),
    [choices.businesses, choices.industries, draft.industryId, query],
  );
  const business = choices.businesses.find((candidate) => candidate.id === draft.businessId);
  const selectedBusinessOption = business ? { value: business.id, label: business.name } : undefined;
  const hasSelectedOption = businessOptions.some((option) => option.value === draft.businessId);
  const neededForms = listNeededForms(business, choices.businessForms);
  const neededFormGroups = listNeededFormGroups(neededForms);

  return (
    <>
      <div className="two-columns">
        <div className="field">
          <label htmlFor="industry-select">大分類</label>
          <select
            id="industry-select"
            value={draft.industryId}
            disabled={props.isDisabled}
            onChange={(event) => {
              setQuery("");
              props.onChangeIndustry(event.target.value);
            }}
          >
            <option value="">{UNSPECIFIED_INDUSTRY_LABEL}</option>
            {industryOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="business-select">小分類</label>
          <select
            id="business-select"
            value={draft.businessId}
            disabled={props.isDisabled}
            onChange={(event) => {
              setQuery("");
              props.onSelectBusiness(event.target.value);
            }}
          >
            <option value="">
              {query.trim() !== "" && businessOptions.length === 0 ? NO_MATCH_PLACEHOLDER : BUSINESS_PLACEHOLDER}
            </option>
            {!hasSelectedOption && selectedBusinessOption ? (
              <option value={selectedBusinessOption.value}>{selectedBusinessOption.label}</option>
            ) : null}
            {businessOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <input
            id="business-search"
            type="search"
            aria-label="小分類の検索"
            placeholder="小分類を検索"
            value={query}
            disabled={props.isDisabled}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
      </div>
      {props.errors.business ? <StatusMessage tone="error">{props.errors.business}</StatusMessage> : null}

      <fieldset className="field-group field-group--divided" aria-labelledby="company-strengths-heading">
        <div>
          <h3 id="company-strengths-heading">貴社の強み</h3>
          <p className="description">お客様が貴社を選ぶ理由は何だと思いますか？　自由に回答してください</p>
        </div>
        {draft.strengths.map((strength, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: 強みの入力欄は3つ固定で並び替えない
          <div key={index} className="field">
            <label htmlFor={`strength-${index}`}>{`${index + 1}つ目${index === 0 ? "（必須）" : ""}`}</label>
            <input
              id={`strength-${index}`}
              type="text"
              maxLength={FREE_TEXT_MAX_LENGTH}
              value={strength}
              disabled={props.isDisabled}
              onChange={(event) => props.onChangeStrength(index, event.target.value)}
            />
          </div>
        ))}
        {props.errors.strength ? <StatusMessage tone="error">{props.errors.strength}</StatusMessage> : null}
      </fieldset>

      {neededFormGroups.map((group) => (
        <fieldset key={group} className="field-group field-group--divided" aria-labelledby={`${group}-form-heading`}>
          <div>
            <h3 id={`${group}-form-heading`}>{FORM_GROUP_LABELS[group]}</h3>
            <p className="description">貴社が行っている{FORM_GROUP_LABELS[group]}を全て選択してください</p>
          </div>
          <div className="choice-grid">
            {neededForms
              .filter((form) => form.formGroup === group)
              .map((form) => (
                <ChoiceCheckbox
                  key={form.id}
                  label={form.name}
                  checked={draft.selectedFormIds.includes(form.id)}
                  isDisabled={props.isDisabled}
                  onChange={(isChecked) => props.onToggleForm(form.id, isChecked)}
                />
              ))}
          </div>
        </fieldset>
      ))}
      {props.errors.forms ? <StatusMessage tone="error">{props.errors.forms}</StatusMessage> : null}

      {business ? (
        <ResourceGate state={props.diagnosisInput} label="事業部門の業務の候補" onRetry={props.onReloadDiagnosisInput}>
          {(input) => {
            const neededFormIds = neededForms.map((form) => form.id);
            const candidates = listCandidateProcesses(input.processes, neededFormIds, draft.selectedFormIds);
            if (candidates.length === 0) {
              const group = neededFormGroups[0];
              return group ? <p className="hint">{buildFormPromptMessage(FORM_GROUP_LABELS[group])}</p> : null;
            }
            return (
              <ProcessChoices
                candidates={candidates}
                input={input}
                selectedProcessIds={draft.selectedProcessIds}
                isDisabled={props.isDisabled}
                onToggle={props.onToggleProcess}
              />
            );
          }}
        </ResourceGate>
      ) : null}
      {props.notice ? <StatusMessage>{props.notice}</StatusMessage> : null}
    </>
  );
}
