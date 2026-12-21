import {
  type DiagnoseRequest,
  type GenerateQuestionsRequest,
  type IndirectTaskAnswer,
  type LaborSavingProcessAnswer,
  PERCENT_TOTAL,
  type ReadProcessLinksRequest,
  type Systemization,
  type ValueCreationProcessAnswer,
} from "@uchino-dx/api-contract";
import { MASTER_B_IDS } from "./diagnosisMasterB";

const DEFAULT_STRENGTH = "手作りの味";
const DEFAULT_ANSWER_TEXT = "毎朝、気温に合わせて水の量を変える";
const DEFAULT_ISSUE_DETAIL = "手作業が多い";

/** 価値創出の固有プロセス「製法を決める」の回答のうち、ケースで指定する内容。 */
export type RecipeAnswerFields = { readonly strength?: string; readonly text?: string };

/** 省力化の業務の回答のうち、ケースで指定する内容。指定の無い人数と時間配分は空欄、システムの割合は 0% にする。 */
export type LaborFields = {
  readonly hasIssue?: boolean;
  readonly issueDetail?: string;
  readonly dedicatedCount?: number;
  readonly concurrentCount?: number;
  readonly concurrentTimeSharePercent?: number;
  readonly systemPercent?: number;
};

function buildSystemization(systemPercent: number): Systemization {
  return {
    paperAndVerbalPercent: PERCENT_TOTAL - systemPercent,
    spreadsheetPercent: 0,
    systemPercent,
    usesDataAnalysis: false,
    usesDataLinkage: false,
  };
}

function buildLaborAnswerFields(fields: LaborFields) {
  const hasIssue = fields.hasIssue ?? true;
  return {
    issue: hasIssue
      ? ({ hasIssue: true, detail: fields.issueDetail ?? DEFAULT_ISSUE_DETAIL } as const)
      : ({ hasIssue: false } as const),
    workload: {
      dedicatedCount: fields.dedicatedCount ?? null,
      concurrentCount: fields.concurrentCount ?? null,
      concurrentTimeSharePercent: fields.concurrentTimeSharePercent ?? null,
    },
    systemization: buildSystemization(fields.systemPercent ?? 0),
  };
}

/** 価値創出の固有プロセス「製法を決める」の、自由記述の回答を作る。 */
export function buildRecipeAnswer(fields: RecipeAnswerFields = {}): ValueCreationProcessAnswer {
  return {
    processId: MASTER_B_IDS.process.recipe,
    answers: [
      {
        strength: fields.strength ?? DEFAULT_STRENGTH,
        question: "どのような工夫をしていますか",
        answer: { kind: "text", text: fields.text ?? DEFAULT_ANSWER_TEXT },
      },
    ],
    systemization: buildSystemization(0),
  };
}

/** 省力化の固有プロセスの回答を作る。困りごとは、指定が無ければ「ある」にする。 */
export function buildLaborSavingAnswer(processId: string, fields: LaborFields = {}): LaborSavingProcessAnswer {
  return { processId, ...buildLaborAnswerFields(fields) };
}

/** 間接業務の回答を作る。困りごとは、指定が無ければ「ある」にする。 */
export function buildIndirectTaskAnswer(indirectTaskId: string, fields: LaborFields = {}): IndirectTaskAnswer {
  return { indirectTaskId, ...buildLaborAnswerFields(fields) };
}

/** 販売形態「店舗」を選んだ、診断送信の要求の本文を作る。指定した業務の回答だけを含める。 */
export function buildDiagnoseRequest(answers: Partial<DiagnoseRequest>): DiagnoseRequest {
  return {
    businessId: MASTER_B_IDS.business,
    selectedFormIds: [MASTER_B_IDS.shopForm],
    strengths: [DEFAULT_STRENGTH],
    valueCreationProcesses: [],
    laborSavingProcesses: [],
    indirectTasks: [],
    ...answers,
  };
}

/** 「製法を決める」の質問を作る、質問生成の要求の本文を作る。 */
export function buildQuestionsRequest(strengths: readonly string[]): GenerateQuestionsRequest {
  return { businessId: MASTER_B_IDS.business, strengths, processIds: [MASTER_B_IDS.process.recipe] };
}

/** 「製法を決める」の回答と「材料を発注する」を指定した、プロセスのつながりの読み取りの要求の本文を作る。 */
export function buildProcessLinksRequest(fields: RecipeAnswerFields = {}): ReadProcessLinksRequest {
  return {
    businessId: MASTER_B_IDS.business,
    valueCreationProcesses: [buildRecipeAnswer(fields)],
    laborSavingProcesses: [{ processId: MASTER_B_IDS.process.materialOrder, systemization: buildSystemization(0) }],
  };
}

/** 診断内容が残らないことを確かめるための、強みと回答。 */
export const SECRET_ANSWER = { strength: "秘伝の味", text: "秘伝の仕込み" };

/** 診断内容が残らないことを確かめるための、診断送信の要求の本文。 */
export const SECRET_DIAGNOSE_REQUEST = buildDiagnoseRequest({
  strengths: [SECRET_ANSWER.strength],
  valueCreationProcesses: [buildRecipeAnswer(SECRET_ANSWER)],
  laborSavingProcesses: [
    buildLaborSavingAnswer(MASTER_B_IDS.process.materialOrder, { dedicatedCount: 1, issueDetail: "発注が漏れる" }),
  ],
});
