import type {
  BusinessChoicesResponse,
  DiagnosisInputResponse,
  IndirectTaskItem,
  ProcessItem,
} from "@uchino-dx/api-contract";
import { useEffect, useRef, useState } from "react";
import { FORM_GROUP_LABELS, INPUT_STEP_NAMES } from "../../constants/labels";
import { listCandidateProcesses, listNeededFormGroups, listNeededForms } from "../../domain/candidates";
import {
  changeIndustry,
  INPUT_STEPS,
  type InputDraft,
  type InputStep,
  listEnteredStrengths,
  selectBusiness,
  setCurrentProcess,
  setQuestions,
  setStrength,
  setStrengthAnswer,
  toggleForm,
  toggleIndirectTask,
  toggleProcess,
  updateIndirectTaskAnswer,
  updateProcessAnswer,
} from "../../domain/draft";
import { areAllProcessesAnswered, listSelectedProcesses, listValueCreationProcessIds } from "../../domain/progress";
import type { StoredDiagnosisResult } from "../../domain/report";
import { useAsyncResource } from "../../hooks/useAsyncResource";
import { useDependencies } from "../../state/dependencies";
import { ensureQuestions } from "../../usecase/ensureQuestions";
import { submitDiagnosis } from "../../usecase/submitDiagnosis";
import { describeProgressFailure } from "../common/describeFailure";
import { ResourceGate } from "../common/ResourceGate";
import { StatusMessage } from "../common/StatusMessage";
import { BusinessDivisionStep } from "./BusinessDivisionStep";
import { BusinessOverviewStep, type OverviewErrors } from "./BusinessOverviewStep";
import { IndirectDepartmentStep } from "./IndirectDepartmentStep";
import { StepIndicator } from "./StepIndicator";

const NUMBER_INPUT_SELECTOR = 'input[type="number"]';
const ANY_INPUT_SELECTOR = "input, textarea, select";

const BUSINESS_DETAILS_NOT_LOADED_MESSAGE = "選んだビジネスの業務を読み込めていません。読み込み直してください。";
const BUSINESS_REQUIRED_MESSAGE = "ビジネスを選択してください。";
const STRENGTH_REQUIRED_MESSAGE = "お客様が自社を選ぶ理由を具体的に入力してください";
const BUSINESS_CHANGED_DISCARDED_MESSAGE = "ビジネスを変えたため、形態の選択と、選んだ業務・回答を破棄しました。";
const FORM_CHANGED_DISCARDED_MESSAGE = "形態の選択を変えたため、対象外になった業務の選択と回答を破棄しました。";
const NO_PROCESS_SELECTED_MESSAGE = "事業概要で選択した業務はありません。";
const GENERATING_QUESTIONS_MESSAGE = "質問を作成しています。しばらくお待ちください";
const DIAGNOSING_MESSAGE = "診断しています。しばらくお待ちください";

/** 形態を選ぶ必要があるのに1つも選んでいないときの案内。 */
function buildFormRequiredMessage(formGroupLabel: string): string {
  return `${formGroupLabel}を1つ以上選択してください。`;
}

const NO_ERRORS: OverviewErrors = { business: "", forms: "", strength: "" };

const STEP_DESCRIPTIONS: Record<InputStep, string> = {
  [INPUT_STEPS.businessOverview]: "貴社の事業に近い業種を選択してください。",
  [INPUT_STEPS.businessDivision]: "すべての業務に回答してください。",
  [INPUT_STEPS.indirectDepartment]: "自社で発生する間接部門の業務を選択し、業務ごとに回答してください。",
};

function findInvalidInput(panel: HTMLElement, selector: string): HTMLInputElement | undefined {
  return [...panel.querySelectorAll<HTMLInputElement>(selector)].find((input) => !input.checkValidity());
}

/** 診断の入力画面。事業概要、事業部門、間接部門の3ステップで入力し、診断を送る。 */
export function InputPage(props: {
  readonly draft: InputDraft;
  readonly updateDraft: (update: (draft: InputDraft) => InputDraft) => void;
  /** 次のステップへ進む。履歴にも積む。 */
  readonly onMoveToStep: (step: InputStep) => void;
  /** 一つ前のステップへ戻る。 */
  readonly onBack: () => void;
  /** 質問の生成中か診断の送信中かが変わったときに呼ぶ。 */
  readonly onBusyChange: (isBusy: boolean) => void;
  readonly onCompleted: (diagnosis: StoredDiagnosisResult) => void;
}) {
  const { draft } = props;
  const { api } = useDependencies();
  const choices = useAsyncResource("business-choices", () => api.getBusinessChoices());
  const indirectTasks = useAsyncResource("indirect-tasks", () => api.getIndirectTasks());
  const diagnosisInput = useAsyncResource(draft.businessId === "" ? null : draft.businessId, () =>
    api.getDiagnosisInput(draft.businessId),
  );
  const [errors, setErrors] = useState<OverviewErrors>(NO_ERRORS);
  const [selectionNotice, setSelectionNotice] = useState("");
  const [busyMessage, setBusyMessage] = useState("");
  const [failureMessage, setFailureMessage] = useState("");
  const isBusyRef = useRef(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const isFirstRender = useRef(true);

  // biome-ignore lint/correctness/useExhaustiveDependencies: ステップか業務が変わったときだけ見出しに移る
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [draft.step, draft.currentProcessId]);

  const choicesData: BusinessChoicesResponse | undefined =
    choices.state.status === "loaded" ? choices.state.data : undefined;
  const inputData: DiagnosisInputResponse | undefined =
    diagnosisInput.state.status === "loaded" ? diagnosisInput.state.data : undefined;
  const business = choicesData?.businesses.find((candidate) => candidate.id === draft.businessId);
  const neededForms = listNeededForms(business, choicesData?.businessForms ?? []);
  const candidates: readonly ProcessItem[] = inputData
    ? listCandidateProcesses(
        inputData.processes,
        neededForms.map((form) => form.id),
        draft.selectedFormIds,
      )
    : [];
  const selected = listSelectedProcesses(draft, candidates);
  const currentProcess = selected.find((process) => process.id === draft.currentProcessId) ?? selected[0];
  const isBusy = busyMessage !== "";
  const { onBusyChange } = props;

  useEffect(() => {
    onBusyChange(isBusy);
    return () => onBusyChange(false);
  }, [isBusy, onBusyChange]);

  function replaceDraft(next: InputDraft): void {
    props.updateDraft(() => next);
  }

  async function runExclusive(message: string, operation: () => Promise<void>): Promise<void> {
    if (isBusyRef.current) return;
    isBusyRef.current = true;
    setBusyMessage(message);
    setFailureMessage("");
    try {
      await operation();
    } finally {
      isBusyRef.current = false;
      setBusyMessage("");
    }
  }

  function handleChangeIndustry(industryId: string): void {
    const change = changeIndustry(draft, industryId, choicesData?.businesses ?? []);
    replaceDraft(change.draft);
    setSelectionNotice(change.hasDiscardedInput ? BUSINESS_CHANGED_DISCARDED_MESSAGE : "");
  }

  function handleSelectBusiness(businessId: string): void {
    const change = selectBusiness(draft, businessId, choicesData?.businesses ?? []);
    replaceDraft(change.draft);
    setErrors((current) => ({ ...current, business: "" }));
    setSelectionNotice(change.hasDiscardedInput ? BUSINESS_CHANGED_DISCARDED_MESSAGE : "");
  }

  function handleToggleForm(formId: string, isChecked: boolean): void {
    const change = toggleForm(draft, formId, isChecked, {
      business,
      forms: choicesData?.businessForms ?? [],
      processes: inputData?.processes ?? [],
    });
    replaceDraft(change.draft);
    setErrors((current) => ({ ...current, forms: "" }));
    setSelectionNotice(change.hasDiscardedInput ? FORM_CHANGED_DISCARDED_MESSAGE : "");
  }

  async function goToDivisionStep(): Promise<void> {
    const formGroups = listNeededFormGroups(neededForms);
    const firstGroup = formGroups[0];
    if (!business) {
      setErrors({ ...NO_ERRORS, business: BUSINESS_REQUIRED_MESSAGE });
      return;
    }
    if (neededForms.length > 0 && draft.selectedFormIds.length === 0 && firstGroup) {
      setErrors({ ...NO_ERRORS, forms: buildFormRequiredMessage(FORM_GROUP_LABELS[firstGroup]) });
      return;
    }
    if (listEnteredStrengths(draft).length === 0) {
      setErrors({ ...NO_ERRORS, strength: STRENGTH_REQUIRED_MESSAGE });
      return;
    }
    if (!inputData) {
      setErrors({ ...NO_ERRORS, business: BUSINESS_DETAILS_NOT_LOADED_MESSAGE });
      return;
    }
    setErrors(NO_ERRORS);
    const valueCreationProcessIds = listValueCreationProcessIds(selected);
    await runExclusive(GENERATING_QUESTIONS_MESSAGE, async () => {
      try {
        const questions = await ensureQuestions({ api, draft, valueCreationProcessIds });
        const firstProcess = selected[0];
        props.updateDraft((current) => {
          const withQuestions = setQuestions(current, questions);
          return firstProcess ? setCurrentProcess(withQuestions, firstProcess.id) : withQuestions;
        });
        props.onMoveToStep(INPUT_STEPS.businessDivision);
      } catch (error) {
        console.warn("質問を生成できなかった", { error });
        setFailureMessage(describeProgressFailure(error));
      }
    });
  }

  function reportInvalidInput(selector: string): boolean {
    const panel = panelRef.current;
    if (!panel) return false;
    const invalid = findInvalidInput(panel, selector);
    invalid?.reportValidity();
    return invalid !== undefined;
  }

  function moveProcess(offset: number): void {
    if (!currentProcess || reportInvalidInput(NUMBER_INPUT_SELECTOR)) return;
    const target = selected[selected.findIndex((process) => process.id === currentProcess.id) + offset];
    if (target) props.updateDraft((current) => setCurrentProcess(current, target.id));
  }

  async function submitDraft(): Promise<void> {
    if (indirectTasks.state.status !== "loaded") return;
    if (!inputData || !business) {
      setFailureMessage(BUSINESS_DETAILS_NOT_LOADED_MESSAGE);
      return;
    }
    if (reportInvalidInput(ANY_INPUT_SELECTOR)) return;
    const tasks = {
      processes: selected,
      indirectTasks: indirectTasks.state.data.filter((task) => draft.selectedIndirectTaskIds.includes(task.id)),
    };
    await runExclusive(DIAGNOSING_MESSAGE, async () => {
      try {
        const submitted = await submitDiagnosis({ api, draft, tasks });
        props.onCompleted({
          response: submitted.response,
          links: submitted.links,
          context: {
            businessName: business.name,
            processes: selected.map(({ id, name, diagnosisType }) => ({ id, name, diagnosisType })),
            indirectTasks: tasks.indirectTasks.map(({ id, name }) => ({ id, name })),
          },
        });
      } catch (error) {
        console.warn("診断を送信できなかった", { error });
        setFailureMessage(describeProgressFailure(error));
      }
    });
  }

  function handleNext(): void {
    setErrors(NO_ERRORS);
    if (draft.step === INPUT_STEPS.businessOverview) void goToDivisionStep();
    if (draft.step === INPUT_STEPS.businessDivision) {
      if (reportInvalidInput(NUMBER_INPUT_SELECTOR)) return;
      if (areAllProcessesAnswered(draft, selected)) props.onMoveToStep(INPUT_STEPS.indirectDepartment);
    }
    if (draft.step === INPUT_STEPS.indirectDepartment) void submitDraft();
  }

  function handleBack(): void {
    setErrors(NO_ERRORS);
    setFailureMessage("");
    if (draft.step > INPUT_STEPS.businessOverview) props.onBack();
  }

  const isNextDisabled =
    isBusy ||
    (draft.step === INPUT_STEPS.businessDivision && (!inputData || !areAllProcessesAnswered(draft, selected)));
  const description =
    draft.step === INPUT_STEPS.businessDivision && inputData && selected.length === 0
      ? NO_PROCESS_SELECTED_MESSAGE
      : STEP_DESCRIPTIONS[draft.step];
  const currentPosition = currentProcess ? selected.findIndex((process) => process.id === currentProcess.id) : -1;

  return (
    <main className="page-main">
      <div className="page-title">
        <h1>診断の入力</h1>
        <p className="description">貴社の事業と、普段の業務について教えてください。</p>
      </div>
      <StepIndicator step={draft.step} />
      <section className="panel" aria-labelledby="step-title">
        <div className="panel__body" ref={panelRef}>
          <h2 id="step-title" ref={headingRef} tabIndex={-1}>
            {INPUT_STEP_NAMES[draft.step]}
          </h2>
          <p className="description">{description}</p>
          {draft.step === INPUT_STEPS.businessOverview ? (
            <ResourceGate state={choices.state} label="業種の選択肢" onRetry={choices.reload}>
              {(data) => (
                <BusinessOverviewStep
                  draft={draft}
                  choices={data}
                  diagnosisInput={diagnosisInput.state}
                  errors={errors}
                  notice={selectionNotice}
                  isDisabled={isBusy}
                  onReloadDiagnosisInput={diagnosisInput.reload}
                  onChangeIndustry={handleChangeIndustry}
                  onSelectBusiness={handleSelectBusiness}
                  onChangeStrength={(index, value) => {
                    replaceDraft(setStrength(draft, index, value));
                    setErrors((current) => ({ ...current, strength: "" }));
                  }}
                  onToggleForm={handleToggleForm}
                  onToggleProcess={(processId, isChecked) => replaceDraft(toggleProcess(draft, processId, isChecked))}
                />
              )}
            </ResourceGate>
          ) : null}
          {draft.step === INPUT_STEPS.businessDivision ? (
            <ResourceGate state={diagnosisInput.state} label="事業部門の業務の候補" onRetry={diagnosisInput.reload}>
              {(data) => (
                <BusinessDivisionStep
                  draft={draft}
                  input={data}
                  selected={selected}
                  currentProcess={currentProcess}
                  onSelectProcess={(processId) => {
                    if (reportInvalidInput(NUMBER_INPUT_SELECTOR)) return;
                    replaceDraft(setCurrentProcess(draft, processId));
                  }}
                  onChangeStrengthAnswer={(processId, strength, answer) =>
                    replaceDraft(setStrengthAnswer(draft, processId, strength, answer))
                  }
                  onChangeProcessAnswer={(processId, update) =>
                    props.updateDraft((current) => updateProcessAnswer(current, processId, update))
                  }
                />
              )}
            </ResourceGate>
          ) : null}
          {draft.step === INPUT_STEPS.indirectDepartment ? (
            <ResourceGate state={indirectTasks.state} label="間接業務の一覧" onRetry={indirectTasks.reload}>
              {(data: readonly IndirectTaskItem[]) => (
                <IndirectDepartmentStep
                  draft={draft}
                  tasks={data}
                  onToggleTask={(taskId, isChecked) => replaceDraft(toggleIndirectTask(draft, taskId, isChecked))}
                  onChangeAnswer={(taskId, update) =>
                    props.updateDraft((current) => updateIndirectTaskAnswer(current, taskId, update))
                  }
                />
              )}
            </ResourceGate>
          ) : null}
          {isBusy ? <StatusMessage>{busyMessage}</StatusMessage> : null}
          {failureMessage ? <StatusMessage tone="error">{failureMessage}</StatusMessage> : null}
        </div>
        <div className="panel__footer">
          <button
            type="button"
            className="button button--ghost"
            disabled={draft.step === INPUT_STEPS.businessOverview || isBusy}
            onClick={handleBack}
          >
            ← 戻る
          </button>
          <div className="panel__actions">
            {draft.step === INPUT_STEPS.businessDivision && selected.length > 0 ? (
              <>
                <button
                  type="button"
                  className="button button--secondary"
                  disabled={currentPosition <= 0}
                  onClick={() => moveProcess(-1)}
                >
                  ← 前の業務へ
                </button>
                <button
                  type="button"
                  className="button button--secondary"
                  disabled={currentPosition >= selected.length - 1}
                  onClick={() => moveProcess(1)}
                >
                  次の業務へ →
                </button>
              </>
            ) : null}
            <button type="button" className="button button--primary" disabled={isNextDisabled} onClick={handleNext}>
              {draft.step === INPUT_STEPS.indirectDepartment ? "診断する" : "次へ →"}
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
