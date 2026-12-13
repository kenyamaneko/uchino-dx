import {
  type BusinessChoice,
  type BusinessFormChoice,
  type GeneratedQuestion,
  type ProcessItem,
  STRENGTH_MAX_COUNT,
  type Systemization,
} from "@uchino-dx/api-contract";
import { listCandidateProcesses, listNeededForms } from "./candidates";
import { buildQuestionKey } from "./questions";
import { createInitialSystemization } from "./systemizationMix";
import { createEmptyWorkloadDraft, type WorkloadDraft } from "./workload";

export const INPUT_STEPS = {
  businessOverview: 0,
  businessDivision: 1,
  indirectDepartment: 2,
} as const;

/** 入力画面のステップ。 */
export type InputStep = (typeof INPUT_STEPS)[keyof typeof INPUT_STEPS];

/** 困りごとの回答。unanswered は未選択。 */
export type IssueDraft = {
  readonly status: "unanswered" | "yes" | "no";
  readonly detail: string;
};

/** 価値創出のプロセスの、強みごとの質問への回答。 */
export type StrengthAnswerDraft = {
  readonly mode: "text" | "unknown";
  readonly text: string;
};

/** 業務ごとの回答。価値創出のプロセスでは、システム化状況だけを使う。 */
export type TaskAnswerDraft = {
  readonly issue: IssueDraft;
  readonly workload: WorkloadDraft;
  readonly systemization: Systemization;
};

/** 入力画面の入力内容。 */
export type InputDraft = {
  readonly step: InputStep;
  readonly industryId: string;
  readonly businessId: string;
  readonly strengths: readonly string[];
  readonly selectedFormIds: readonly string[];
  readonly selectedProcessIds: readonly string[];
  readonly currentProcessId: string;
  readonly questions: readonly GeneratedQuestion[];
  readonly strengthAnswers: Readonly<Record<string, StrengthAnswerDraft>>;
  readonly processAnswers: Readonly<Record<string, TaskAnswerDraft>>;
  readonly selectedIndirectTaskIds: readonly string[];
  readonly indirectTaskAnswers: Readonly<Record<string, TaskAnswerDraft>>;
};

/** 変更の結果。hasDiscardedInput は、入力済みの内容を破棄したか。 */
export type DraftChange = {
  readonly draft: InputDraft;
  readonly hasDiscardedInput: boolean;
};

/** 何も入力していない入力内容。 */
export function createInitialDraft(): InputDraft {
  return {
    step: INPUT_STEPS.businessOverview,
    industryId: "",
    businessId: "",
    strengths: Array.from({ length: STRENGTH_MAX_COUNT }, () => ""),
    selectedFormIds: [],
    selectedProcessIds: [],
    currentProcessId: "",
    questions: [],
    strengthAnswers: {},
    processAnswers: {},
    selectedIndirectTaskIds: [],
    indirectTaskAnswers: {},
  };
}

/** まだ入力していない業務の回答。 */
export function createEmptyTaskAnswer(): TaskAnswerDraft {
  return {
    issue: { status: "unanswered", detail: "" },
    workload: createEmptyWorkloadDraft(),
    systemization: createInitialSystemization(),
  };
}

/** 空白を除いた、入力済みの強み。 */
export function listEnteredStrengths(draft: InputDraft): readonly string[] {
  return draft.strengths.map((strength) => strength.trim()).filter((strength) => strength !== "");
}

/** 業務の回答。まだ入力していないときは初期値。 */
export function getTaskAnswer(answers: Readonly<Record<string, TaskAnswerDraft>>, id: string): TaskAnswerDraft {
  return answers[id] ?? createEmptyTaskAnswer();
}

/** 強みの質問への回答。まだ入力していないときは自由記述で空。 */
export function getStrengthAnswer(draft: InputDraft, processId: string, strength: string): StrengthAnswerDraft {
  return draft.strengthAnswers[buildQuestionKey(processId, strength)] ?? { mode: "text", text: "" };
}

/** 入力画面のステップを変える。 */
export function setStep(draft: InputDraft, step: InputStep): InputDraft {
  return { ...draft, step };
}

/** 強みの入力欄の1つを書き換える。 */
export function setStrength(draft: InputDraft, index: number, value: string): InputDraft {
  return { ...draft, strengths: draft.strengths.map((strength, i) => (i === index ? value : strength)) };
}

function hasEnteredBusinessDetails(draft: InputDraft): boolean {
  return (
    draft.selectedFormIds.length > 0 ||
    draft.selectedProcessIds.length > 0 ||
    Object.keys(draft.processAnswers).length > 0 ||
    Object.keys(draft.strengthAnswers).length > 0
  );
}

/** ビジネスを変える。形態の選択、選んだ業務と回答、生成した質問を破棄し、入力した強みと間接部門の入力は残す。 */
export function changeBusiness(draft: InputDraft, businessId: string): DraftChange {
  if (draft.businessId === businessId) return { draft, hasDiscardedInput: false };
  return {
    draft: {
      ...draft,
      businessId,
      selectedFormIds: [],
      selectedProcessIds: [],
      currentProcessId: "",
      questions: [],
      strengthAnswers: {},
      processAnswers: {},
    },
    hasDiscardedInput: hasEnteredBusinessDetails(draft),
  };
}

/** 業種を変える。選んでいるビジネスが別の業種のものなら、ビジネスの選択を外す。 */
export function changeIndustry(
  draft: InputDraft,
  industryId: string,
  businesses: readonly BusinessChoice[],
): DraftChange {
  const withIndustry = { ...draft, industryId };
  const current = businesses.find((business) => business.id === draft.businessId);
  if (industryId !== "" && current && current.industryId !== industryId) return changeBusiness(withIndustry, "");
  return { draft: withIndustry, hasDiscardedInput: false };
}

/** ビジネスを選ぶ。対応する業種も入る。 */
export function selectBusiness(
  draft: InputDraft,
  businessId: string,
  businesses: readonly BusinessChoice[],
): DraftChange {
  const business = businesses.find((candidate) => candidate.id === businessId);
  const changed = changeBusiness(draft, businessId);
  return {
    draft: { ...changed.draft, industryId: business?.industryId ?? changed.draft.industryId },
    hasDiscardedInput: changed.hasDiscardedInput,
  };
}

/** 形態の選択を切り替える。候補から外れた業務の選択は破棄する。 */
export function toggleForm(
  draft: InputDraft,
  formId: string,
  isChecked: boolean,
  context: {
    readonly business: BusinessChoice | undefined;
    readonly forms: readonly BusinessFormChoice[];
    readonly processes: readonly ProcessItem[];
  },
): DraftChange {
  const selectedFormIds = isChecked
    ? [...new Set([...draft.selectedFormIds, formId])]
    : draft.selectedFormIds.filter((id) => id !== formId);
  const neededFormIds = listNeededForms(context.business, context.forms).map((form) => form.id);
  const candidateIds = new Set(
    listCandidateProcesses(context.processes, neededFormIds, selectedFormIds).map((p) => p.id),
  );
  const selectedProcessIds = draft.selectedProcessIds.filter((id) => candidateIds.has(id));
  const hasDiscardedInput = selectedProcessIds.length !== draft.selectedProcessIds.length;
  const processAnswers = Object.fromEntries(
    Object.entries(draft.processAnswers).filter(([processId]) => candidateIds.has(processId)),
  );
  return {
    draft: {
      ...draft,
      selectedFormIds,
      selectedProcessIds,
      processAnswers,
      currentProcessId: selectedProcessIds.includes(draft.currentProcessId) ? draft.currentProcessId : "",
    },
    hasDiscardedInput,
  };
}

/** 固有プロセスの選択を切り替える。 */
export function toggleProcess(draft: InputDraft, processId: string, isChecked: boolean): InputDraft {
  const selectedProcessIds = isChecked
    ? [...new Set([...draft.selectedProcessIds, processId])]
    : draft.selectedProcessIds.filter((id) => id !== processId);
  return { ...draft, selectedProcessIds };
}

/** 間接業務の選択を切り替える。 */
export function toggleIndirectTask(draft: InputDraft, indirectTaskId: string, isChecked: boolean): InputDraft {
  const selectedIndirectTaskIds = isChecked
    ? [...new Set([...draft.selectedIndirectTaskIds, indirectTaskId])]
    : draft.selectedIndirectTaskIds.filter((id) => id !== indirectTaskId);
  return { ...draft, selectedIndirectTaskIds };
}

/** 質問に答える固有プロセスを切り替える。 */
export function setCurrentProcess(draft: InputDraft, processId: string): InputDraft {
  return { ...draft, currentProcessId: processId };
}

/** 強みの質問への回答を書き換える。 */
export function setStrengthAnswer(
  draft: InputDraft,
  processId: string,
  strength: string,
  answer: StrengthAnswerDraft,
): InputDraft {
  return { ...draft, strengthAnswers: { ...draft.strengthAnswers, [buildQuestionKey(processId, strength)]: answer } };
}

/** 生成した質問を保持する。 */
export function setQuestions(draft: InputDraft, questions: readonly GeneratedQuestion[]): InputDraft {
  return { ...draft, questions };
}

/** 事業部門の業務の回答を更新する。 */
export function updateProcessAnswer(
  draft: InputDraft,
  processId: string,
  update: (answer: TaskAnswerDraft) => TaskAnswerDraft,
): InputDraft {
  return {
    ...draft,
    processAnswers: { ...draft.processAnswers, [processId]: update(getTaskAnswer(draft.processAnswers, processId)) },
  };
}

/** 間接業務の回答を更新する。 */
export function updateIndirectTaskAnswer(
  draft: InputDraft,
  indirectTaskId: string,
  update: (answer: TaskAnswerDraft) => TaskAnswerDraft,
): InputDraft {
  return {
    ...draft,
    indirectTaskAnswers: {
      ...draft.indirectTaskAnswers,
      [indirectTaskId]: update(getTaskAnswer(draft.indirectTaskAnswers, indirectTaskId)),
    },
  };
}

/** 困りごとの選択を変える。「ない」にしたときは詳細を消す。 */
export function setIssueStatus(answer: TaskAnswerDraft, status: "yes" | "no"): TaskAnswerDraft {
  return { ...answer, issue: { status, detail: status === "yes" ? answer.issue.detail : "" } };
}
