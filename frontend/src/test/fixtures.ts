import type {
  BusinessChoicesResponse,
  DailyLimitStatusResponse,
  DiagnoseResponse,
  DiagnosisInputResponse,
  GenerateQuestionsResponse,
  IndirectTasksResponse,
  ReadProcessLinksResponse,
} from "@uchino-dx/api-contract";

export const METAL_BUSINESS_ID = "test-business-metal";
export const HOUSE_BUSINESS_ID = "test-business-house";
export const BAKERY_BUSINESS_ID = "test-business-bakery";

export const businessChoicesFixture: BusinessChoicesResponse = {
  industries: [
    { id: "test-industry-manufacturing", code: "E", name: "製造業" },
    { id: "test-industry-construction", code: "D", name: "建設業" },
  ],
  businessModels: [{ id: "test-model-production", name: "モノ生産型" }],
  businessForms: [
    { id: "test-form-store", formGroup: "sales", name: "店舗" },
    { id: "test-form-prime", formGroup: "contract", name: "元請" },
    { id: "test-form-mall", formGroup: "sales", name: "ECモール" },
    { id: "test-form-sub", formGroup: "contract", name: "下請" },
  ],
  businesses: [
    {
      id: METAL_BUSINESS_ID,
      name: "金属加工",
      industryId: "test-industry-manufacturing",
      businessModelId: "test-model-production",
      hasSalesForm: false,
      hasContractForm: false,
    },
    {
      id: BAKERY_BUSINESS_ID,
      name: "製パン・菓子製造",
      industryId: "test-industry-manufacturing",
      businessModelId: "test-model-production",
      hasSalesForm: true,
      hasContractForm: false,
    },
    {
      id: HOUSE_BUSINESS_ID,
      name: "住宅建築",
      industryId: "test-industry-construction",
      businessModelId: "test-model-production",
      hasSalesForm: false,
      hasContractForm: true,
    },
  ],
};

export const metalDiagnosisInputFixture: DiagnosisInputResponse = {
  stages: [
    { id: "test-stage-5", number: 5, name: "引合い・見積・すり合わせ" },
    { id: "test-stage-8", number: 8, name: "提供" },
    { id: "test-stage-10", number: 10, name: "提供完了の確認" },
  ],
  processes: [
    {
      id: "test-process-method",
      stageId: "test-stage-5",
      name: "加工方法を決定する",
      diagnosisType: "value_creation",
      businessFormIds: [],
    },
    {
      id: "test-process-estimate",
      stageId: "test-stage-5",
      name: "工数を見積もり、納期を回答する",
      diagnosisType: "value_creation",
      businessFormIds: [],
    },
    {
      id: "test-process-schedule",
      stageId: "test-stage-8",
      name: "設備・作業を割り当てる",
      diagnosisType: "value_creation",
      businessFormIds: [],
    },
    {
      id: "test-process-record",
      stageId: "test-stage-10",
      name: "加工・検査実績を記録する",
      diagnosisType: "labor_saving",
      businessFormIds: [],
    },
  ],
};

export const houseDiagnosisInputFixture: DiagnosisInputResponse = {
  stages: [
    { id: "test-stage-6", number: 6, name: "受注・契約" },
    { id: "test-stage-8", number: 8, name: "提供" },
  ],
  processes: [
    {
      id: "test-process-prime-contract",
      stageId: "test-stage-6",
      name: "元請として請負契約を結ぶ",
      diagnosisType: "value_creation",
      businessFormIds: ["test-form-prime"],
    },
    {
      id: "test-process-sub-contract",
      stageId: "test-stage-6",
      name: "下請として請負内容を確認する",
      diagnosisType: "value_creation",
      businessFormIds: ["test-form-sub"],
    },
    {
      id: "test-process-site",
      stageId: "test-stage-8",
      name: "現場の工程を管理する",
      diagnosisType: "value_creation",
      businessFormIds: [],
    },
  ],
};

export const bakeryDiagnosisInputFixture: DiagnosisInputResponse = {
  stages: [{ id: "test-stage-8", number: 8, name: "提供" }],
  processes: [
    {
      id: "test-process-bake",
      stageId: "test-stage-8",
      name: "パンを焼く",
      diagnosisType: "value_creation",
      businessFormIds: [],
    },
  ],
};

/** 利用上限に達していない、利用上限の確認の応答。 */
export const dailyLimitStatusFixture: DailyLimitStatusResponse = { hasReachedDailyLimit: false };

export const indirectTasksFixture: IndirectTasksResponse = {
  indirectTasks: [
    {
      id: "test-indirect-invoice",
      category: "お金",
      name: "請求・入金確認",
      checkContent: "請求書の発行、取引との照合、入金確認",
      adoptionEaseRank: 3,
    },
    {
      id: "test-indirect-payroll",
      category: "人",
      name: "給与計算",
      checkContent: "勤怠の取り込み、計算、外部委託の範囲",
      adoptionEaseRank: 2,
    },
    {
      id: "test-indirect-expense",
      category: "お金",
      name: "経費精算",
      checkContent: "立替の申請、承認、領収書の管理",
      adoptionEaseRank: 1,
    },
  ],
};

/** 金属加工で、価値創出の3業務と強み1つに対する質問。 */
export function buildQuestionsFixture(strength: string): GenerateQuestionsResponse {
  return {
    questions: metalDiagnosisInputFixture.processes
      .filter((process) => process.diagnosisType === "value_creation")
      .map((process) => ({
        processId: process.id,
        strength,
        question: `${process.name}のプロセスで、${strength}に関わる工夫を教えてください。`,
        answerExample: `${process.name}で、過去の案件を参考にしている`,
      })),
  };
}

export const processLinksFixture: ReadProcessLinksResponse = {
  links: [
    { fromProcessId: "test-process-method", toProcessId: "test-process-estimate" },
    { fromProcessId: "test-process-estimate", toProcessId: "test-process-schedule" },
    { fromProcessId: "test-process-schedule", toProcessId: "test-process-record" },
    { fromProcessId: "test-process-record", toProcessId: "test-process-unknown" },
  ],
};

const zeroSystemization = { score: 0, systemPercent: 0, usesDataAnalysis: false, usesDataLinkage: false };

export const diagnoseResponseFixture: DiagnoseResponse = {
  valueCreationResults: [
    {
      processId: "test-process-method",
      coreness: 1,
      systemization: { score: 4, systemPercent: 40, usesDataAnalysis: false, usesDataLinkage: false },
      isProposalTarget: false,
    },
    { processId: "test-process-estimate", coreness: 3, systemization: zeroSystemization, isProposalTarget: true },
    {
      processId: "test-process-schedule",
      coreness: 2,
      systemization: { score: 7, systemPercent: 70, usesDataAnalysis: false, usesDataLinkage: false },
      isProposalTarget: false,
    },
  ],
  laborSavingResults: [
    {
      processId: "test-process-record",
      fullTimeEquivalent: 0.2,
      notIntroducedFullTimeEquivalent: 0.2,
      systemization: { score: 7, systemPercent: 70, usesDataAnalysis: false, usesDataLinkage: false },
      isProposalTarget: false,
    },
  ],
  indirectTaskResults: [
    {
      indirectTaskId: "test-indirect-invoice",
      fullTimeEquivalent: 0.6,
      notIntroducedFullTimeEquivalent: 0.36,
      systemization: { score: 4, systemPercent: 40, usesDataAnalysis: false, usesDataLinkage: false },
      isProposalTarget: true,
    },
    {
      indirectTaskId: "test-indirect-payroll",
      fullTimeEquivalent: 3.2,
      notIntroducedFullTimeEquivalent: 3.2,
      systemization: { score: 27, systemPercent: 90, usesDataAnalysis: true, usesDataLinkage: true },
      isProposalTarget: false,
    },
    {
      indirectTaskId: "test-indirect-expense",
      fullTimeEquivalent: null,
      notIntroducedFullTimeEquivalent: null,
      systemization: zeroSystemization,
      isProposalTarget: false,
    },
  ],
  proposals: [
    {
      kind: "offenseInvestment",
      target: { type: "process", processId: "test-process-estimate", name: "工数を見積もり、納期を回答する" },
      summary: "短納期で対応できる強みを伸ばすこと",
      whatToDo: "見積と納期回答を、自社のやり方に合った独自のシステムにすることをおすすめします。",
      reason: "短納期への対応が自社のいちばんの強みです。",
      benefit: "過去の作業時間と設備の空きをデータで確認できます。",
      implementationMethod: "独自開発",
      problemSummary: null,
      candidateProducts: [],
      productConfirmation: "",
    },
    {
      kind: "defenseInvestment",
      target: { type: "indirect_task", indirectTaskId: "test-indirect-invoice", name: "請求・入金確認" },
      summary: "入金確認にかかる手間を減らすこと",
      whatToDo: "請求書と銀行の入金明細を照合できる製品を導入します。",
      reason: "入金確認に、毎月かなりの手間がかかっています。",
      benefit: "自動で照合できる分は任せ、金額の違いや未入金の確認に時間を使えます。",
      implementationMethod: "パッケージ製品の導入",
      problemSummary: "入金の照合を手作業で行っている",
      candidateProducts: [
        {
          productId: "test-product-a",
          name: "テスト債権管理クラウド",
          referenceUrl: "https://example.com/a",
          fit: "fits",
          capabilities: "入金消込",
          requiredSetup: "銀行口座の連携",
          missingRequirements: [],
          confirmations: [],
          evidenceUrls: ["https://example.com/a/evidence"],
        },
        {
          productId: "test-product-b",
          name: "テスト請求クラウド",
          referenceUrl: "https://example.com/b",
          fit: "partially_fits",
          capabilities: "請求書発行",
          requiredSetup: "なし",
          missingRequirements: ["入金消込"],
          confirmations: [],
          evidenceUrls: ["https://example.com/b/evidence"],
        },
      ],
      productConfirmation: "今使っている請求ソフトや銀行の明細を取り込めるか確認します。",
    },
  ],
  noProposalReasons: [],
  utilizationIdeas: [
    {
      productId: "test-product-a",
      productName: "テスト債権管理クラウド",
      processId: "test-process-record",
      processName: "加工・検査実績を記録する",
      idea: "実績の記録にも同じ製品を使えます。",
      confirmations: ["記録項目を取り込めるか確認します"],
    },
  ],
  hasExcludedCandidatesOrIdeas: false,
};

/** 提案も活用案もなく、提案が1件もないときの理由を持つ診断の応答を作る。 */
export function buildDiagnoseResponseWithoutProposals(
  noProposalReasons: DiagnoseResponse["noProposalReasons"],
): DiagnoseResponse {
  return { ...diagnoseResponseFixture, proposals: [], noProposalReasons, utilizationIdeas: [] };
}

export const diagnoseResponseWithoutIndirectTaskFixture: DiagnoseResponse = {
  ...diagnoseResponseFixture,
  indirectTaskResults: [],
};
