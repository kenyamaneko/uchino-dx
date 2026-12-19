import type { Issue, StrengthAnswer, Systemization, Workload } from "./diagnosisAnswers";
import { AiOutputInvalidError } from "./errors";
import type { BusinessProduct, IndirectProduct } from "./products";

/** 投資区分。攻めの投資は offenseInvestment、守りの投資は defenseInvestment。 */
export type ProposalKind = "offenseInvestment" | "defenseInvestment";

/** 省力化の業務の困りごとと専任換算人数。専任換算人数を算定できないときは undefined。 */
type LaborSavingLoad = {
  readonly issue: Issue;
  readonly workload: Workload;
  readonly fullTimeEquivalent: number | undefined;
  readonly notIntroducedFullTimeEquivalent: number | undefined;
};

/** 攻めの投資の対象。コア度が2点以上の価値創出のプロセス。 */
export type OffenseInvestmentTarget = {
  readonly kind: "offenseInvestment";
  readonly type: "process";
  readonly id: string;
  readonly name: string;
  readonly coreness: number;
  readonly answers: readonly StrengthAnswer[];
  readonly systemization: Systemization;
};

/** 守りの投資の対象の固有プロセス。 */
export type DefenseInvestmentProcessTarget = LaborSavingLoad & {
  readonly kind: "defenseInvestment";
  readonly type: "process";
  readonly id: string;
  readonly name: string;
  readonly systemization: Systemization;
};

/** 守りの投資の対象の間接業務。 */
export type DefenseInvestmentIndirectTaskTarget = LaborSavingLoad & {
  readonly kind: "defenseInvestment";
  readonly type: "indirect_task";
  readonly id: string;
  readonly name: string;
  readonly checkContent: string;
  readonly systemization: Systemization;
};

/** 提案の対象。攻めの投資の固有プロセス、守りの投資の固有プロセス、守りの投資の間接業務のいずれか。 */
export type ProposalTarget =
  | OffenseInvestmentTarget
  | DefenseInvestmentProcessTarget
  | DefenseInvestmentIndirectTaskTarget;

/** 選んだ形態に当てはまる固有プロセスのうち、提案の対象にならなかったもの。 */
export type NonProposalTargetProcess = {
  readonly id: string;
  readonly name: string;
};

/** 製品適合・提案文・活用案の生成に渡す内容。 */
export type InvestmentProposalRequest = {
  readonly businessName: string;
  readonly businessModelName: string;
  readonly strengths: readonly string[];
  readonly targets: readonly ProposalTarget[];
  readonly businessProducts: readonly BusinessProduct[];
  readonly indirectProducts: readonly IndirectProduct[];
  readonly nonProposalTargetProcesses: readonly NonProposalTargetProcess[];
};

/** 製品の適合。 */
export type ProductFitJudgement = "fits" | "partially_fits" | "does_not_fit";

/** AI が判定した、製品の適合。 */
export type ProductFitDraft = {
  readonly productId: string;
  readonly fit: ProductFitJudgement;
  readonly capabilities: string;
  readonly requiredSetup: string;
  readonly missingRequirements: readonly string[];
  readonly confirmations: readonly string[];
  readonly evidenceUrls: readonly string[];
};

/** AI が作った、対象1件の提案。 */
export type TargetProposalDraft = {
  readonly targetId: string;
  readonly problemSummary: string;
  readonly productFits: readonly ProductFitDraft[];
  readonly implementationMethod: string;
  readonly candidateProductIds: readonly string[];
  readonly productConfirmation: string;
  readonly summary: string;
  readonly whatToDo: string;
  readonly reason: string;
  readonly benefit: string;
};

/**
 * 提案文の生成で AI が作った、対象1件の提案。
 * 問題の要約は間接業務の読み取りで得るため持たない。間接業務の製品の適合も、間接業務の読み取りで得るため、空にしてよい。
 */
export type ProposalTextDraft = Omit<TargetProposalDraft, "problemSummary">;

/** AI が作った、導入後の活用案。 */
export type UtilizationIdeaDraft = {
  readonly productId: string;
  readonly processId: string;
  readonly idea: string;
  readonly confirmations: readonly string[];
};

/** 提案文の生成の出力。 */
export type InvestmentProposalTextDraft = {
  readonly targetProposals: readonly ProposalTextDraft[];
  readonly utilizationIdeas: readonly UtilizationIdeaDraft[];
};

/** AI の出力。 */
export type InvestmentProposalDraft = {
  readonly targetProposals: readonly TargetProposalDraft[];
  readonly utilizationIdeas: readonly UtilizationIdeaDraft[];
};

/** 提案する製品の候補。不適合の製品は含まない。 */
export type CandidateProduct = {
  readonly productId: string;
  readonly name: string;
  readonly referenceUrl: string;
  readonly fit: "fits" | "partially_fits";
  readonly capabilities: string;
  readonly requiredSetup: string;
  readonly missingRequirements: readonly string[];
  readonly confirmations: readonly string[];
  readonly evidenceUrls: readonly string[];
};

/** 提案1件。 */
export type Proposal = {
  readonly kind: ProposalKind;
  readonly target: { readonly type: "process" | "indirect_task"; readonly id: string; readonly name: string };
  readonly summary: string;
  readonly whatToDo: string;
  readonly reason: string;
  readonly benefit: string;
  readonly implementationMethod: string;
  readonly problemSummary: string | undefined;
  readonly candidateProducts: readonly CandidateProduct[];
  readonly productConfirmation: string;
};

/** 導入後に広げられる使い方。 */
export type UtilizationIdea = {
  readonly productId: string;
  readonly productName: string;
  readonly processId: string;
  readonly processName: string;
  readonly idea: string;
  readonly confirmations: readonly string[];
};

/** 診断結果に載せる条件を満たさず除いた、AI が挙げた候補製品または活用案。運用で原因を追えるように、理由を持つ。 */
export type ExcludedCandidateOrIdea = {
  readonly reason: string;
  readonly detail: string;
};

/** 提案の組み立て結果。 */
export type AssembledProposals = {
  readonly proposals: readonly Proposal[];
  readonly utilizationIdeas: readonly UtilizationIdea[];
  readonly discarded: readonly ExcludedCandidateOrIdea[];
};

export const CANDIDATE_PRODUCT_MAX_COUNT = 3;

type ProductCatalogEntry = {
  readonly name: string;
  readonly referenceUrl: string;
  readonly evidenceUrls: ReadonlySet<string>;
};

function buildBusinessCatalog(products: readonly BusinessProduct[]): Map<string, ProductCatalogEntry> {
  return new Map(
    products.map((product) => [
      product.productId,
      { name: product.name, referenceUrl: product.referenceUrl, evidenceUrls: new Set(product.evidenceUrls) },
    ]),
  );
}

function buildIndirectCatalog(products: readonly IndirectProduct[]): Map<string, ProductCatalogEntry> {
  const catalog = new Map<string, { name: string; referenceUrl: string; evidenceUrls: Set<string> }>();
  for (const product of products) {
    const entry = catalog.get(product.productId) ?? {
      name: product.name,
      referenceUrl: product.referenceUrl,
      evidenceUrls: new Set<string>(),
    };
    entry.evidenceUrls.add(product.evidenceUrl);
    catalog.set(product.productId, entry);
  }
  return catalog;
}

function requireText(value: string, targetId: string, field: string): void {
  if (value.trim() === "") throw new AiOutputInvalidError(`提案の${field}が空: ${targetId}`);
}

function verifyTargetProposals(
  targets: readonly ProposalTarget[],
  drafts: readonly TargetProposalDraft[],
): Map<string, TargetProposalDraft> {
  const targetIds = new Set(targets.map((target) => target.id));
  const byTargetId = new Map<string, TargetProposalDraft>();
  for (const draft of drafts) {
    if (!targetIds.has(draft.targetId)) {
      throw new AiOutputInvalidError(`提案が、対象にしていないIDを指している: ${draft.targetId}`);
    }
    if (byTargetId.has(draft.targetId)) {
      throw new AiOutputInvalidError(`同じ対象の提案が重複している: ${draft.targetId}`);
    }
    byTargetId.set(draft.targetId, draft);
  }
  for (const target of targets) {
    const draft = byTargetId.get(target.id);
    if (draft === undefined) throw new AiOutputInvalidError(`対象の提案が無い: ${target.id}`);
    requireText(draft.summary, target.id, "要点");
    requireText(draft.whatToDo, target.id, "「何をすべきか」");
    requireText(draft.reason, target.id, "「理由」");
    requireText(draft.benefit, target.id, "「メリット」");
    requireText(draft.implementationMethod, target.id, "実装方法");
    if (target.type === "indirect_task") requireText(draft.problemSummary, target.id, "問題の要約");
  }
  return byTargetId;
}

function resolveCandidateProducts(
  draft: TargetProposalDraft,
  catalog: ReadonlyMap<string, ProductCatalogEntry>,
): { readonly candidates: CandidateProduct[]; readonly discarded: ExcludedCandidateOrIdea[] } {
  const discarded: ExcludedCandidateOrIdea[] = [];
  const verifiedFits = new Map<string, CandidateProduct>();
  for (const fit of draft.productFits) {
    const product = catalog.get(fit.productId);
    if (product === undefined) {
      discarded.push({ reason: "候補にない製品IDの適合判定", detail: `${draft.targetId} ${fit.productId}` });
      continue;
    }
    if (fit.fit === "does_not_fit") continue;
    const evidenceUrls = fit.evidenceUrls.filter((url) => product.evidenceUrls.has(url));
    if (evidenceUrls.length === 0) {
      discarded.push({
        reason: "診断マスターの根拠URLに無い根拠の適合判定",
        detail: `${draft.targetId} ${fit.productId}`,
      });
      continue;
    }
    verifiedFits.set(fit.productId, {
      productId: fit.productId,
      name: product.name,
      referenceUrl: product.referenceUrl,
      fit: fit.fit,
      capabilities: fit.capabilities,
      requiredSetup: fit.requiredSetup,
      missingRequirements: fit.missingRequirements,
      confirmations: fit.confirmations,
      evidenceUrls,
    });
  }
  const candidates: CandidateProduct[] = [];
  for (const productId of draft.candidateProductIds) {
    const candidate = verifiedFits.get(productId);
    if (candidate === undefined) {
      discarded.push({ reason: "適合を確認できていない候補製品", detail: `${draft.targetId} ${productId}` });
      continue;
    }
    if (!candidates.some((existing) => existing.productId === productId)) candidates.push(candidate);
  }
  return { candidates: candidates.slice(0, CANDIDATE_PRODUCT_MAX_COUNT), discarded };
}

function resolveUtilizationIdeas(
  drafts: readonly UtilizationIdeaDraft[],
  proposedProductNames: ReadonlyMap<string, string>,
  nonProposalTargetProcesses: readonly NonProposalTargetProcess[],
): { readonly ideas: UtilizationIdea[]; readonly discarded: ExcludedCandidateOrIdea[] } {
  const discarded: ExcludedCandidateOrIdea[] = [];
  const processNames = new Map(nonProposalTargetProcesses.map((process) => [process.id, process.name]));
  const ideas: UtilizationIdea[] = [];
  for (const draft of drafts) {
    const productName = proposedProductNames.get(draft.productId);
    if (productName === undefined) {
      discarded.push({
        reason: "提案の候補製品に載っていない製品の活用案",
        detail: `${draft.productId} ${draft.processId}`,
      });
      continue;
    }
    const processName = processNames.get(draft.processId);
    if (processName === undefined) {
      discarded.push({
        reason: "選んだ形態に当てはまる提案の対象でない固有プロセスの一覧に載っていない固有プロセスの活用案",
        detail: `${draft.productId} ${draft.processId}`,
      });
      continue;
    }
    ideas.push({
      productId: draft.productId,
      productName,
      processId: draft.processId,
      processName,
      idea: draft.idea,
      confirmations: draft.confirmations,
    });
  }
  return { ideas, discarded };
}

/**
 * AI の出力を、診断マスターと照合して提案に組み立てる。
 * 対象の提案が過不足なくあり、本文が空でないことを確かめる。合わないときは AiOutputInvalidError になる。
 * 候補製品と活用案は、診断結果に載せる条件を満たすものだけを残し、残さなかった出力は discarded に載せる。
 * 活用案の製品は、固有プロセスと間接業務のどちらの提案でも、提案の候補製品に限る。活用案の業務は、提案の対象でない固有プロセスに限る。
 * 提案は対象の順に並ぶ。
 */
export function assembleInvestmentProposals(
  request: InvestmentProposalRequest,
  draft: InvestmentProposalDraft,
): AssembledProposals {
  const draftsByTargetId = verifyTargetProposals(request.targets, draft.targetProposals);
  const businessCatalog = buildBusinessCatalog(request.businessProducts);
  const indirectCatalog = buildIndirectCatalog(request.indirectProducts);
  const discarded: ExcludedCandidateOrIdea[] = [];
  const proposedProductNames = new Map<string, string>();
  const proposals: Proposal[] = [];
  for (const target of request.targets) {
    const targetDraft = draftsByTargetId.get(target.id);
    if (targetDraft === undefined) throw new AiOutputInvalidError(`対象の提案が無い: ${target.id}`);
    const catalog = target.type === "indirect_task" ? indirectCatalog : businessCatalog;
    const { candidates: candidateProducts, discarded: discardedCandidates } = resolveCandidateProducts(
      targetDraft,
      catalog,
    );
    discarded.push(...discardedCandidates);
    for (const candidate of candidateProducts) proposedProductNames.set(candidate.productId, candidate.name);
    proposals.push({
      kind: target.kind,
      target: { type: target.type, id: target.id, name: target.name },
      summary: targetDraft.summary,
      whatToDo: targetDraft.whatToDo,
      reason: targetDraft.reason,
      benefit: targetDraft.benefit,
      implementationMethod: targetDraft.implementationMethod,
      problemSummary: target.type === "indirect_task" ? targetDraft.problemSummary : undefined,
      candidateProducts,
      productConfirmation: targetDraft.productConfirmation,
    });
  }
  const { ideas: utilizationIdeas, discarded: discardedIdeas } = resolveUtilizationIdeas(
    draft.utilizationIdeas,
    proposedProductNames,
    request.nonProposalTargetProcesses,
  );
  return { proposals, utilizationIdeas, discarded: [...discarded, ...discardedIdeas] };
}
