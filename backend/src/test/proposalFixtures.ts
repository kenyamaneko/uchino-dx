import type {
  DefenseInvestmentIndirectTaskTarget,
  InvestmentProposalDraft,
  InvestmentProposalRequest,
  OffenseInvestmentTarget,
  ProductFitDraft,
  ProposalTextDraft,
  TargetProposalDraft,
} from "../domain/investmentProposal";
import type { BusinessProduct, IndirectProduct } from "../domain/products";
import { createSystemization, createWorkload } from "./answerFixtures";
import { createTestId } from "./testId";

export const OFFENSE_INVESTMENT_PROCESS_ID = createTestId(101);
export const INDIRECT_TASK_ID = createTestId(102);
export const NON_PROPOSAL_TARGET_PROCESS_ID = createTestId(103);
export const BUSINESS_PRODUCT_ID = createTestId(201);
export const OTHER_BUSINESS_PRODUCT_ID = createTestId(202);
export const INDIRECT_PRODUCT_ID = createTestId(203);

export const BUSINESS_EVIDENCE_URL = "https://example.com/evidence/business";
export const INDIRECT_EVIDENCE_URL = "https://example.com/evidence/indirect";

export const offenseInvestmentTarget: OffenseInvestmentTarget = {
  kind: "offenseInvestment",
  type: "process",
  id: OFFENSE_INVESTMENT_PROCESS_ID,
  name: "接客する",
  coreness: 3,
  answers: [{ strength: "対応が早い", question: "質問", answer: { kind: "text", text: "毎朝確認する" } }],
  systemization: createSystemization(),
};

export const indirectTarget: DefenseInvestmentIndirectTaskTarget = {
  kind: "defenseInvestment",
  type: "indirect_task",
  id: INDIRECT_TASK_ID,
  name: "経費精算",
  checkContent: "立替の申請、承認、領収書の管理",
  issue: { hasIssue: true, detail: "紙で回している" },
  workload: createWorkload({ dedicatedCount: 2 }),
  fullTimeEquivalent: 2,
  notIntroducedFullTimeEquivalent: 2,
  systemization: createSystemization(),
};

export const businessProduct: BusinessProduct = {
  productId: BUSINESS_PRODUCT_ID,
  name: "接客支援くん",
  referenceUrl: "https://example.com/business-product",
  capabilitySummary: "接客履歴の管理",
  evidenceUrls: [BUSINESS_EVIDENCE_URL],
};

export const otherBusinessProduct: BusinessProduct = {
  productId: OTHER_BUSINESS_PRODUCT_ID,
  name: "予約くん",
  referenceUrl: "https://example.com/other-product",
  capabilitySummary: "予約の管理",
  evidenceUrls: ["https://example.com/evidence/other"],
};

export const indirectProduct: IndirectProduct = {
  productId: INDIRECT_PRODUCT_ID,
  name: "経費精算クラウド",
  referenceUrl: "https://example.com/indirect-product",
  indirectProductCategoryName: "経費精算",
  capabilitySummary: "経費の申請と承認",
  evidenceUrl: INDIRECT_EVIDENCE_URL,
};

/** 攻めの投資と守りの投資の対象を1件ずつ持つ、提案の生成のリクエスト。 */
export function createProposalRequest(overrides: Partial<InvestmentProposalRequest> = {}): InvestmentProposalRequest {
  return {
    businessName: "小売店",
    businessModelName: "モノ仕入販売型",
    strengths: ["対応が早い"],
    targets: [offenseInvestmentTarget, indirectTarget],
    businessProducts: [businessProduct, otherBusinessProduct],
    indirectProducts: [indirectProduct],
    nonProposalTargetProcesses: [{ id: NON_PROPOSAL_TARGET_PROCESS_ID, name: "仕入れる" }],
    ...overrides,
  };
}

/** 製品の適合。製品と根拠URLを指定すると、適合する内容になる。 */
export function createProductFit(
  productId: string,
  evidenceUrl: string,
  overrides: Partial<ProductFitDraft> = {},
): ProductFitDraft {
  return {
    productId,
    fit: "fits",
    capabilities: "要件に対応する",
    requiredSetup: "",
    missingRequirements: [],
    confirmations: [],
    evidenceUrls: [evidenceUrl],
    ...overrides,
  };
}

/** AI が作った、対象1件の提案。対象が間接業務のときは、問題の要約も持つ。 */
export function createTargetDraft(targetId: string, overrides: Partial<TargetProposalDraft> = {}): TargetProposalDraft {
  return {
    targetId,
    problemSummary: targetId === INDIRECT_TASK_ID ? "紙の申請が滞る" : "",
    productFits: [],
    implementationMethod: "パッケージの導入",
    candidateProductIds: [],
    productConfirmation: "",
    summary: "システムを導入すること",
    whatToDo: "導入する",
    reason: "強みを支えるから",
    benefit: "時間が減る",
    ...overrides,
  };
}

/** 提案文の生成で AI が作った、対象1件の提案。問題の要約は持たない。 */
export function createProposalText(targetId: string, overrides: Partial<ProposalTextDraft> = {}): ProposalTextDraft {
  const { problemSummary: _problemSummary, ...text } = createTargetDraft(targetId);
  return { ...text, ...overrides };
}

/** 攻めの投資の対象と間接業務の対象に、それぞれ製品を候補にした提案を持つ、AI の出力。 */
export function createProposalDraft(overrides: Partial<InvestmentProposalDraft> = {}): InvestmentProposalDraft {
  return {
    targetProposals: [
      createTargetDraft(OFFENSE_INVESTMENT_PROCESS_ID, {
        productFits: [createProductFit(BUSINESS_PRODUCT_ID, BUSINESS_EVIDENCE_URL)],
        candidateProductIds: [BUSINESS_PRODUCT_ID],
      }),
      createTargetDraft(INDIRECT_TASK_ID, {
        productFits: [createProductFit(INDIRECT_PRODUCT_ID, INDIRECT_EVIDENCE_URL)],
        candidateProductIds: [INDIRECT_PRODUCT_ID],
      }),
    ],
    utilizationIdeas: [],
    ...overrides,
  };
}
