import {
  API_PATHS,
  type BusinessChoicesResponse,
  buildDiagnosisInputPath,
  type DiagnoseResponse,
  type DiagnosisInputResponse,
  type GenerateQuestionsResponse,
  type IndirectTasksResponse,
} from "@uchino-dx/api-contract";
import { HttpResponse, http } from "msw";

const BUSINESS_MODEL_ID = "01900000-0000-7000-8000-000000000101";
const MANUFACTURING_INDUSTRY_ID = "01900000-0000-7000-8000-000000000201";
const RETAIL_INDUSTRY_ID = "01900000-0000-7000-8000-000000000202";
const MANUFACTURING_STAGE_ID = "01900000-0000-7000-8000-000000000502";
const SALES_STAGE_ID = "01900000-0000-7000-8000-000000000503";
const BOARD_BUSINESS_ID = "01900000-0000-7000-8000-000000000403";
const BLEND_PROCESS_ID = "01900000-0000-7000-8000-000000000631";

/** テストボード製造の、事業部門の業務の候補を取得する API のパス。 */
export const BOARD_DIAGNOSIS_INPUT_PATH = buildDiagnosisInputPath(BOARD_BUSINESS_ID);

/** テストボード製造の、省力化の固有プロセス『出荷を手配する』の ID。 */
export const SHIPPING_PROCESS_ID = "01900000-0000-7000-8000-000000000632";

const businessChoices: BusinessChoicesResponse = {
  industries: [
    { id: MANUFACTURING_INDUSTRY_ID, code: "E", name: "製造業" },
    { id: RETAIL_INDUSTRY_ID, code: "I", name: "卸売業、小売業" },
  ],
  businessModels: [{ id: BUSINESS_MODEL_ID, name: "モノ生産型" }],
  businessForms: [
    { id: "01900000-0000-7000-8000-000000000301", formGroup: "sales", name: "店舗" },
    { id: "01900000-0000-7000-8000-000000000302", formGroup: "sales", name: "独自EC" },
    { id: "01900000-0000-7000-8000-000000000303", formGroup: "contract", name: "元請" },
    { id: "01900000-0000-7000-8000-000000000304", formGroup: "contract", name: "下請" },
  ],
  businesses: [
    {
      id: "01900000-0000-7000-8000-000000000401",
      name: "テストベーカリー",
      industryId: RETAIL_INDUSTRY_ID,
      businessModelId: BUSINESS_MODEL_ID,
      hasSalesForm: true,
      hasContractForm: false,
    },
    {
      id: "01900000-0000-7000-8000-000000000402",
      name: "テスト金属加工",
      industryId: MANUFACTURING_INDUSTRY_ID,
      businessModelId: BUSINESS_MODEL_ID,
      hasSalesForm: false,
      hasContractForm: true,
    },
    {
      id: BOARD_BUSINESS_ID,
      name: "テストボード製造",
      industryId: MANUFACTURING_INDUSTRY_ID,
      businessModelId: BUSINESS_MODEL_ID,
      hasSalesForm: false,
      hasContractForm: false,
    },
  ],
};

const boardDiagnosisInput: DiagnosisInputResponse = {
  stages: [
    { id: MANUFACTURING_STAGE_ID, number: 2, name: "製造" },
    { id: SALES_STAGE_ID, number: 3, name: "販売" },
  ],
  processes: [
    {
      id: BLEND_PROCESS_ID,
      stageId: MANUFACTURING_STAGE_ID,
      name: "配合を決める",
      diagnosisType: "value_creation",
      businessFormIds: [],
    },
    {
      id: SHIPPING_PROCESS_ID,
      stageId: SALES_STAGE_ID,
      name: "出荷を手配する",
      diagnosisType: "labor_saving",
      businessFormIds: [],
    },
  ],
};

const indirectTasks: IndirectTasksResponse = {
  indirectTasks: [
    {
      id: "01900000-0000-7000-8000-000000000701",
      category: "お金",
      name: "請求書発行",
      checkContent: "請求書の作成と送付の方法",
      adoptionEaseRank: 1,
    },
    {
      id: "01900000-0000-7000-8000-000000000702",
      category: "人",
      name: "勤怠管理",
      checkContent: "出退勤の記録と集計の方法",
      adoptionEaseRank: 2,
    },
  ],
};

/** 『配合を決める』の、強み『均一な品質』の質問。 */
export const blendQuestionsResponse: GenerateQuestionsResponse = {
  questions: [
    {
      processId: BLEND_PROCESS_ID,
      strength: "均一な品質",
      question: "配合を決めるのプロセスで、均一な品質のために何を工夫していますか",
      answerExample: "原料の水分を量ってから水の量を決める",
    },
  ],
};

/** 『出荷を手配する』だけを、困りごとがないと回答したときの診断結果。 */
export const shippingWithoutIssueResponse: DiagnoseResponse = {
  valueCreationResults: [],
  laborSavingResults: [
    {
      processId: SHIPPING_PROCESS_ID,
      fullTimeEquivalent: null,
      notIntroducedFullTimeEquivalent: null,
      systemization: { score: 0, systemPercent: 0, usesDataAnalysis: false, usesDataLinkage: false },
      isProposalTarget: false,
    },
  ],
  indirectTaskResults: [],
  proposals: [],
  noProposalReasons: ["no_labor_saving_issue"],
  utilizationIdeas: [],
  hasExcludedCandidatesOrIdeas: false,
};

/** テスト用の診断マスター A の、ビジネスの選択肢を返すハンドラ。 */
export function createBusinessChoicesHandler() {
  return http.get(API_PATHS.businessChoices, () => HttpResponse.json(businessChoices));
}

/** テストボード製造の、事業部門の業務の候補を返すハンドラ。 */
export function createBoardDiagnosisInputHandler() {
  return http.get(BOARD_DIAGNOSIS_INPUT_PATH, () => HttpResponse.json(boardDiagnosisInput));
}

/** テスト用の診断マスター A の、間接業務の一覧を返すハンドラ。 */
export function createIndirectTasksHandler() {
  return http.get(API_PATHS.indirectTasks, () => HttpResponse.json(indirectTasks));
}
