import type { Proposal, UtilizationIdea } from "./investmentProposal";
import type { NoProposalReason } from "./investmentSelection";

/** システム化状況の点数（0から30）と、システム化状況の項目。 */
export type SystemizationResult = {
  readonly score: number;
  readonly systemPercent: number;
  readonly usesDataAnalysis: boolean;
  readonly usesDataLinkage: boolean;
};

/** 価値創出の固有プロセスの結果。 */
export type ValueCreationProcessResult = {
  readonly processId: string;
  readonly coreness: number;
  readonly systemization: SystemizationResult;
  readonly isProposalTarget: boolean;
};

/** 省力化の業務の結果。算定できない専任換算人数は undefined。 */
export type LaborSavingResult = {
  readonly fullTimeEquivalent: number | undefined;
  readonly notIntroducedFullTimeEquivalent: number | undefined;
  readonly systemization: SystemizationResult;
  readonly isProposalTarget: boolean;
};

/** 省力化の固有プロセスの結果。 */
export type LaborSavingProcessResult = LaborSavingResult & { readonly processId: string };

/** 間接業務の結果。 */
export type IndirectTaskResult = LaborSavingResult & { readonly indirectTaskId: string };

/** 診断の結果。 */
export type DiagnosisResult = {
  readonly valueCreationResults: readonly ValueCreationProcessResult[];
  readonly laborSavingResults: readonly LaborSavingProcessResult[];
  readonly indirectTaskResults: readonly IndirectTaskResult[];
  readonly proposals: readonly Proposal[];
  /** 提案が1件もないときの理由。提案が1件でもあるときは空。 */
  readonly noProposalReasons: readonly NoProposalReason[];
  readonly utilizationIdeas: readonly UtilizationIdea[];
  /** AI が挙げた候補製品または活用案のうち、診断結果に載せる条件を満たさず除いたものがあるとき true。 */
  readonly hasExcludedCandidatesOrIdeas: boolean;
};
