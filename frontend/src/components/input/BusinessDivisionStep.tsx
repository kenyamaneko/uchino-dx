import { FREE_TEXT_MAX_LENGTH, type ProcessItem } from "@uchino-dx/api-contract";
import { FREE_TEXT_ROWS } from "../../constants/form";
import {
  getStrengthAnswer,
  getTaskAnswer,
  type InputDraft,
  listEnteredStrengths,
  type StrengthAnswerDraft,
  type TaskAnswerDraft,
} from "../../domain/draft";
import { isStrengthAnswered } from "../../domain/progress";
import { findQuestion } from "../../domain/questions";
import { assertNever } from "../../utils/assertNever";
import { StatusMessage } from "../common/StatusMessage";
import { AnswerSection } from "./AnswerSection";
import { SystemizationField } from "./SystemizationField";
import { TaskAnswerFields } from "./TaskAnswerFields";

/** 質問を作れなかった強みの案内。 */
function buildQuestionUnavailableMessage(strength: string): string {
  return `強み「${strength}」の質問を表示できませんでした。この強みへの回答は不要です。診断には、回答できた質問だけを使います。`;
}

const ANSWER_MODES = [
  { value: "text", label: "工夫がある" },
  { value: "unknown", label: "工夫は特にない" },
] as const;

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
          <fieldset key={strength} className="question" data-unanswered={!isStrengthAnswered(answer)}>
            <legend>{question.question}</legend>
            <div className="inline-choices">
              {ANSWER_MODES.map((option) => (
                <label key={option.value} className="inline-choice">
                  <input
                    type="radio"
                    name={`${idPrefix}-mode`}
                    value={option.value}
                    required
                    checked={answer.mode === option.value}
                    onChange={() => props.onChangeAnswer(strength, { ...answer, mode: option.value })}
                  />
                  {option.label}
                </label>
              ))}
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

/** 事業部門の入力。選んだ業務を一覧で表示して回答する。 */
export function BusinessDivisionStep(props: {
  readonly draft: InputDraft;
  readonly selected: readonly ProcessItem[];
  readonly unanswered: ReadonlySet<string>;
  readonly onChangeStrengthAnswer: (processId: string, strength: string, answer: StrengthAnswerDraft) => void;
  readonly onChangeProcessAnswer: (processId: string, update: (answer: TaskAnswerDraft) => TaskAnswerDraft) => void;
}) {
  if (props.selected.length === 0) return null;
  return (
    <div className="task-list">
      {props.selected.map((process) => (
        <AnswerSection key={process.id} task={process} answered={!props.unanswered.has(process.id)}>
          <ProcessAnswerFields
            draft={props.draft}
            process={process}
            onChangeStrengthAnswer={props.onChangeStrengthAnswer}
            onChangeProcessAnswer={props.onChangeProcessAnswer}
          />
        </AnswerSection>
      ))}
    </div>
  );
}
