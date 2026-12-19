import { type DiagnosisInputResponse, FREE_TEXT_MAX_LENGTH, type ProcessItem } from "@uchino-dx/api-contract";
import { FREE_TEXT_ROWS } from "../../constants/form";
import {
  getStrengthAnswer,
  getTaskAnswer,
  type InputDraft,
  listEnteredStrengths,
  type StrengthAnswerDraft,
  type TaskAnswerDraft,
} from "../../domain/draft";
import { isProcessAnswered } from "../../domain/progress";
import { findQuestion } from "../../domain/questions";
import { assertNever } from "../../utils/assertNever";
import { StatusMessage } from "../common/StatusMessage";
import { SystemizationField } from "./SystemizationField";
import { TaskAnswerFields } from "./TaskAnswerFields";

/** 入力の完了件数の表示。 */
function buildProgressText(completed: number, total: number): string {
  return `${completed} / ${total} 件完了`;
}

/** 質問を作れなかった強みの案内。 */
function buildQuestionUnavailableMessage(strength: string): string {
  return `強み「${strength}」の質問を表示できませんでした。この強みへの回答は不要です。診断には、回答できた質問だけを使います。`;
}

const ANSWER_MODE_LABELS: Record<StrengthAnswerDraft["mode"], string> = {
  text: "自由記述で回答",
  unknown: "わからない・特になし",
};

function readAnswerMode(value: string): StrengthAnswerDraft["mode"] {
  if (value === "text" || value === "unknown") return value;
  throw new Error(`回答の選択が想定外の値: ${value}`);
}

function StrengthQuestions(props: {
  readonly draft: InputDraft;
  readonly process: ProcessItem;
  readonly onChangeAnswer: (strength: string, answer: StrengthAnswerDraft) => void;
}) {
  const { draft, process } = props;
  return (
    <div className="question-list">
      {listEnteredStrengths(draft).map((strength) => {
        const question = findQuestion(draft.questions, process.id, strength);
        if (!question) {
          return (
            <StatusMessage key={strength} tone="info">
              {buildQuestionUnavailableMessage(strength)}
            </StatusMessage>
          );
        }
        const answer = getStrengthAnswer(draft, process.id, strength);
        const idPrefix = `question-${process.id}-${draft.strengths.indexOf(strength)}`;
        return (
          <fieldset key={strength} className="question">
            <legend>{question.question}</legend>
            <p className="hint">{`回答例：${question.answerExample}`}</p>
            <div className="field">
              <label htmlFor={`${idPrefix}-mode`}>回答の選択</label>
              <select
                id={`${idPrefix}-mode`}
                value={answer.mode}
                onChange={(event) =>
                  props.onChangeAnswer(strength, {
                    ...answer,
                    mode: readAnswerMode(event.target.value),
                  })
                }
              >
                {(Object.keys(ANSWER_MODE_LABELS) as StrengthAnswerDraft["mode"][]).map((mode) => (
                  <option key={mode} value={mode}>
                    {ANSWER_MODE_LABELS[mode]}
                  </option>
                ))}
              </select>
            </div>
            {answer.mode === "text" ? (
              <div className="field">
                <label htmlFor={`${idPrefix}-text`}>具体的な工夫</label>
                <textarea
                  id={`${idPrefix}-text`}
                  rows={FREE_TEXT_ROWS}
                  maxLength={FREE_TEXT_MAX_LENGTH}
                  value={answer.text}
                  onChange={(event) => props.onChangeAnswer(strength, { ...answer, text: event.target.value })}
                />
              </div>
            ) : null}
          </fieldset>
        );
      })}
    </div>
  );
}

function ProcessAnswerFields(props: {
  readonly draft: InputDraft;
  readonly process: ProcessItem;
  readonly onChangeStrengthAnswer: (processId: string, strength: string, answer: StrengthAnswerDraft) => void;
  readonly onChangeProcessAnswer: (processId: string, update: (answer: TaskAnswerDraft) => TaskAnswerDraft) => void;
}) {
  const { draft, process } = props;
  switch (process.diagnosisType) {
    case "labor_saving":
      return (
        <TaskAnswerFields
          idPrefix={`process-${process.id}`}
          name={process.name}
          answer={getTaskAnswer(draft.processAnswers, process.id)}
          onChange={(update) => props.onChangeProcessAnswer(process.id, update)}
        />
      );
    case "value_creation":
      return (
        <>
          <StrengthQuestions
            draft={draft}
            process={process}
            onChangeAnswer={(strength, answer) => props.onChangeStrengthAnswer(process.id, strength, answer)}
          />
          <SystemizationField
            label={process.name}
            value={getTaskAnswer(draft.processAnswers, process.id).systemization}
            onChange={(systemization) =>
              props.onChangeProcessAnswer(process.id, (current) => ({ ...current, systemization }))
            }
          />
        </>
      );
    default:
      return assertNever(process.diagnosisType);
  }
}

/** 事業部門の入力。選んだ業務を1件ずつ表示して回答する。 */
export function BusinessDivisionStep(props: {
  readonly draft: InputDraft;
  readonly input: DiagnosisInputResponse;
  readonly selected: readonly ProcessItem[];
  readonly currentProcess: ProcessItem | undefined;
  readonly onSelectProcess: (processId: string) => void;
  readonly onChangeStrengthAnswer: (processId: string, strength: string, answer: StrengthAnswerDraft) => void;
  readonly onChangeProcessAnswer: (processId: string, update: (answer: TaskAnswerDraft) => TaskAnswerDraft) => void;
}) {
  const { draft, input, selected, currentProcess } = props;
  if (selected.length === 0 || !currentProcess) return null;
  const stage = input.stages.find((candidate) => candidate.id === currentProcess.stageId);
  if (stage === undefined) throw new Error(`業務の工程が診断入力にない: ${currentProcess.stageId}`);
  const completedCount = selected.filter((process) => isProcessAnswered(draft, process)).length;
  return (
    <>
      <StatusMessage>{buildProgressText(completedCount, selected.length)}</StatusMessage>
      <div className="process-tabs">
        {selected.map((process) => {
          const isDone = isProcessAnswered(draft, process);
          return (
            <button
              key={process.id}
              type="button"
              className="button button--chip"
              aria-pressed={process.id === currentProcess.id}
              aria-label={`${process.name}${isDone ? "、完了" : "、未回答"}`}
              onClick={() => props.onSelectProcess(process.id)}
            >
              <span aria-hidden="true">{isDone ? "✓" : "○"}</span> {process.name}
            </button>
          );
        })}
      </div>
      <h3>{currentProcess.name}</h3>
      <p className="description">{stage.name}</p>
      <ProcessAnswerFields
        draft={draft}
        process={currentProcess}
        onChangeStrengthAnswer={props.onChangeStrengthAnswer}
        onChangeProcessAnswer={props.onChangeProcessAnswer}
      />
    </>
  );
}
