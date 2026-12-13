import { AiOutputInvalidError } from "./errors";
import type {
  DefenseInvestmentIndirectTaskTarget,
  InvestmentProposalDraft,
  InvestmentProposalTextDraft,
  ProductFitDraft,
  TargetProposalDraft,
} from "./investmentProposal";
import type { IndirectProduct } from "./products";

/** 間接業務の問題の読み取りと製品の提案に渡す内容。 */
export type IndirectTaskAnalysisRequest = {
  readonly businessName: string;
  readonly businessModelName: string;
  readonly targets: readonly DefenseInvestmentIndirectTaskTarget[];
  readonly indirectProducts: readonly IndirectProduct[];
};

/** AI が間接業務1件について読み取った、解決すべき問題と、間接部門向け製品の適合。 */
export type IndirectTaskAnalysisDraft = {
  readonly targetId: string;
  readonly problemSummary: string;
  readonly productFits: readonly ProductFitDraft[];
};

/**
 * 間接業務の問題の読み取りが、対象の間接業務を1件ずつ過不足なく含み、問題の要約が空でないことを確かめる。
 * 合わないときは AiOutputInvalidError になる。製品の適合は、提案の組み立てで候補製品と照合する。
 */
export function verifyIndirectTaskAnalyses(
  targets: readonly DefenseInvestmentIndirectTaskTarget[],
  analyses: readonly IndirectTaskAnalysisDraft[],
): IndirectTaskAnalysisDraft[] {
  const targetIds = new Set(targets.map((target) => target.id));
  const analyzed = new Set<string>();
  for (const analysis of analyses) {
    if (!targetIds.has(analysis.targetId)) {
      throw new AiOutputInvalidError(`間接業務の読み取りが、対象にしていないIDを指している: ${analysis.targetId}`);
    }
    if (analyzed.has(analysis.targetId)) {
      throw new AiOutputInvalidError(`同じ間接業務の読み取りが重複している: ${analysis.targetId}`);
    }
    if (analysis.problemSummary.trim() === "") {
      throw new AiOutputInvalidError(`間接業務の問題の要約が空: ${analysis.targetId}`);
    }
    analyzed.add(analysis.targetId);
  }
  const missing = targets.filter((target) => !analyzed.has(target.id));
  if (missing.length > 0) {
    throw new AiOutputInvalidError(`間接業務の読み取りが無い: ${missing.map((target) => target.id).join(", ")}`);
  }
  return [...analyses];
}

/**
 * 提案文の生成の出力に、間接業務の読み取り（問題の要約と製品の適合）を合わせて、提案の組み立てに渡す形にする。
 */
export function combineProposalDrafts(
  analyses: readonly IndirectTaskAnalysisDraft[],
  texts: InvestmentProposalTextDraft,
): InvestmentProposalDraft {
  const analysisByTargetId = new Map(analyses.map((analysis) => [analysis.targetId, analysis]));
  const targetProposals: TargetProposalDraft[] = texts.targetProposals.map((text) => {
    const analysis = analysisByTargetId.get(text.targetId);
    return analysis === undefined
      ? { ...text, problemSummary: "" }
      : { ...text, problemSummary: analysis.problemSummary, productFits: analysis.productFits };
  });
  return { targetProposals, utilizationIdeas: texts.utilizationIdeas };
}
