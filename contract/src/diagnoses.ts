import type { Issue, StrengthAnswer, Systemization } from "./answers";

/**
 * 価値創出のプロセスの回答。強みごとの回答とシステム化状況。
 * answers は、質問を表示できた強みの回答だけを持つ。質問を表示できた強みが無いときは、空の配列になる。
 */
export type ValueCreationProcessAnswer = {
  readonly processId: string;
  readonly answers: readonly StrengthAnswer[];
  readonly systemization: Systemization;
};

/** 省力化の固有プロセスの回答。 */
export type LaborSavingProcessAnswer = {
  readonly processId: string;
  readonly issue: Issue;
  readonly workloadDegree: number;
  readonly systemization: Systemization;
};

/** 間接業務の回答。 */
export type IndirectTaskAnswer = {
  readonly indirectTaskId: string;
  readonly issue: Issue;
  readonly workloadDegree: number;
  readonly systemization: Systemization;
};

/**
 * 診断送信 API のリクエスト。
 * selectedFormIds は、ビジネスが選ぶ形態区分（販売形態または受注形態）で選んだ形態のID。
 * サーバーは回答を保存しないため、診断に必要な回答をすべて送る。
 */
export type DiagnoseRequest = {
  readonly businessId: string;
  readonly selectedFormIds: readonly string[];
  readonly strengths: readonly string[];
  readonly valueCreationProcesses: readonly ValueCreationProcessAnswer[];
  readonly laborSavingProcesses: readonly LaborSavingProcessAnswer[];
  readonly indirectTasks: readonly IndirectTaskAnswer[];
};

/** システム化状況の点数（0から100）と内訳。 */
export type SystemizationResult = {
  readonly score: number;
  readonly systemPercent: number;
  readonly usesDataAnalysis: boolean;
  readonly usesDataLinkage: boolean;
};

/** 価値創出のプロセスの診断結果。coreness はコア度（0から3）。 */
export type ValueCreationProcessResult = {
  readonly processId: string;
  readonly coreness: number;
  readonly systemization: SystemizationResult;
  readonly isProposalTarget: boolean;
};

/** 困り度合い。困りごとがないときは0、あるときは1から3。 */
export type IssueDegree = 0 | 1 | 2 | 3;

/** 省力化の業務の診断結果。負担の度合いは0から100。 */
export type LaborSavingResult = {
  readonly workloadDegree: number;
  readonly issueDegree: IssueDegree;
  readonly systemization: SystemizationResult;
  readonly isProposalTarget: boolean;
};

/** 省力化の固有プロセスの診断結果。 */
export type LaborSavingProcessResult = LaborSavingResult & { readonly processId: string };

/** 間接業務の診断結果。負担の度合いが大きい順。 */
export type IndirectTaskResult = LaborSavingResult & { readonly indirectTaskId: string };

/** 投資区分。攻めの投資は offenseInvestment、守りの投資は defenseInvestment。 */
export type ProposalKind = "offenseInvestment" | "defenseInvestment";

/** 提案の対象。固有プロセスか間接業務。 */
export type ProposalTarget =
  | { readonly type: "process"; readonly processId: string; readonly name: string }
  | { readonly type: "indirect_task"; readonly indirectTaskId: string; readonly name: string };

/** 製品の適合判定。適合は fits、一部適合は partially_fits。不適合の製品は応答に含めない。 */
export type ProductFit = "fits" | "partially_fits";

/** 提案する製品の候補。evidenceUrls は、診断マスターに登録された根拠URLのうち、判定の根拠にしたもの（1件以上）。 */
export type CandidateProduct = {
  readonly productId: string;
  readonly name: string;
  readonly referenceUrl: string;
  readonly fit: ProductFit;
  readonly capabilities: string;
  readonly requiredSetup: string;
  readonly missingRequirements: readonly string[];
  readonly confirmations: readonly string[];
  readonly evidenceUrls: readonly string[];
};

/**
 * 提案1件。
 * summary は提案の要点（「〜する」の形）。problemSummary は間接業務の困りごとから読み取った問題の要約で、固有プロセスでは null。
 * implementationConfirmation は導入前の確認事項。candidateProducts は最大3件で、空のときは製品を比較しない提案。
 */
export type Proposal = {
  readonly kind: ProposalKind;
  readonly target: ProposalTarget;
  readonly summary: string;
  readonly whatToDo: string;
  readonly reason: string;
  readonly benefit: string;
  readonly problemSummary: string | null;
  readonly candidateProducts: readonly CandidateProduct[];
  readonly implementationConfirmation: string;
};

/** 導入後に広げられる使い方。提案した製品を、提案の対象でない固有プロセスに使う案。 */
export type UtilizationIdea = {
  readonly productId: string;
  readonly productName: string;
  readonly processId: string;
  readonly processName: string;
  readonly idea: string;
};

export const NO_PROPOSAL_REASONS = [
  "no_related_process",
  "no_labor_saving_issue",
  "labor_saving_systemized",
  "labor_saving_no_workload",
] as const;

/**
 * 提案が1件もないときの理由の種別。
 * - no_related_process: 回答した価値創出のプロセスに、コア度が2点以上のものがない（価値創出のプロセスを1件も回答していない場合を含む）
 * - no_labor_saving_issue: 困りごとのある省力化の業務（省力化の固有プロセス・間接業務）がない
 * - labor_saving_systemized: 困りごとのある省力化の業務にシステムの割合が100%のものがある
 * - labor_saving_no_workload: 困りごとのある省力化の業務に負担の度合いが0のものがある
 */
export type NoProposalReason = (typeof NO_PROPOSAL_REASONS)[number];

/**
 * 診断送信 API の応答。
 * proposals は表示順（攻めの投資が先で、コア度の高い順、同じコア度のときは AI がコア度の高い順に並べた順。守りの投資は、困り度合い・負担の度合い・システム未導入割合から算定した優先度の高い順）。
 * noProposalReasons は、proposals が空のときの理由の一覧で、当てはまる種別をすべて NO_PROPOSAL_REASONS の順に並べる。
 * proposals が1件でもあるときは空の配列。
 * hasExcludedCandidatesOrIdeas は、AI が挙げた候補製品または活用案のうち、診断結果に載せる条件を満たさず除いたものがあるとき true。
 */
export type DiagnoseResponse = {
  readonly valueCreationResults: readonly ValueCreationProcessResult[];
  readonly laborSavingResults: readonly LaborSavingProcessResult[];
  readonly indirectTaskResults: readonly IndirectTaskResult[];
  readonly proposals: readonly Proposal[];
  readonly noProposalReasons: readonly NoProposalReason[];
  readonly utilizationIdeas: readonly UtilizationIdea[];
  readonly hasExcludedCandidatesOrIdeas: boolean;
};
