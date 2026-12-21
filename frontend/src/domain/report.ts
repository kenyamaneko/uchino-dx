import {
  type DiagnoseResponse,
  type IndirectTaskItem,
  NO_PROPOSAL_REASONS,
  type NoProposalReason,
  type ProcessItem,
  type ProcessLink,
  type Proposal,
  type ProposalTarget,
  type SystemizationResult,
} from "@uchino-dx/api-contract";
import { CORENESS_MAX } from "../constants/labels";

const NO_PROPOSAL_REASON_MESSAGES = {
  no_related_process: "強みと関連するプロセスを見つけられませんでした。",
  no_labor_saving_issue: "困りごとのある業務がありませんでした。",
  labor_saving_systemized: "システム化が十分に進んでいて、提案できることがありませんでした。",
  labor_saving_unmeasurable: "困りごとのある業務は、人数を計算できませんでした。",
} as const satisfies Record<NoProposalReason, string>;

/** 診断結果の表示に使う名前。診断を送ったときのビジネス・固有プロセス・間接業務の名前を保持する。 */
export type ReportContext = {
  readonly businessName: string;
  readonly processes: readonly Pick<ProcessItem, "id" | "name" | "diagnosisType">[];
  readonly indirectTasks: readonly Pick<IndirectTaskItem, "id" | "name">[];
};

/** 診断結果。links は、プロセスのつながりを読み取れなかったとき null。 */
export type StoredDiagnosisResult = {
  readonly response: DiagnoseResponse;
  readonly links: readonly ProcessLink[] | null;
  readonly context: ReportContext;
};

/** 強みとシステム化状況の表の1行。coreness は価値創出のプロセスだけが持ち、省力化では null。 */
export type ProcessRow = {
  readonly processId: string;
  readonly name: string;
  readonly coreness: number | null;
  readonly systemization: SystemizationResult;
  readonly isProposalTarget: boolean;
};

/** 回答された固有プロセスの、表の行。診断マスターの表示順。診断結果に無い業務は除く。 */
export function buildProcessRows(context: ReportContext, diagnosis: DiagnoseResponse): readonly ProcessRow[] {
  return context.processes.flatMap((process): ProcessRow[] => {
    const valueCreation = diagnosis.valueCreationResults.find((result) => result.processId === process.id);
    if (valueCreation) {
      return [
        {
          processId: process.id,
          name: process.name,
          coreness: valueCreation.coreness,
          systemization: valueCreation.systemization,
          isProposalTarget: valueCreation.isProposalTarget,
        },
      ];
    }
    const laborSaving = diagnosis.laborSavingResults.find((result) => result.processId === process.id);
    if (laborSaving) {
      return [
        {
          processId: process.id,
          name: process.name,
          coreness: null,
          systemization: laborSaving.systemization,
          isProposalTarget: laborSaving.isProposalTarget,
        },
      ];
    }
    return [];
  });
}

/** コア度の表示。3点のうち、コア度の点数分を強調する。 */
export function buildStars(coreness: number): readonly boolean[] {
  return Array.from({ length: CORENESS_MAX }, (_, index) => index < coreness);
}

/** システム化状況の項目。システムの割合と、データ分析・データ連携の有無。 */
export function formatSystemizationBreakdown(result: SystemizationResult): string {
  const usage = result.usesDataAnalysis
    ? result.usesDataLinkage
      ? "分析と連携あり"
      : "分析あり・連携なし"
    : result.usesDataLinkage
      ? "分析なし・連携あり"
      : "分析と連携なし";
  return `${result.systemPercent}%・${usage}`;
}

/** 間接部門の図の1行。fullTimeEquivalent は算定できないとき null。 */
export type IndirectChartRow = {
  readonly indirectTaskId: string;
  readonly name: string;
  readonly fullTimeEquivalent: number | null;
  readonly systemization: SystemizationResult;
  readonly isProposalTarget: boolean;
};

/** 間接業務の図の行。専任換算人数の多い順に並べ、算定できないものは最後にする。 */
export function buildIndirectChartRows(
  context: ReportContext,
  diagnosis: DiagnoseResponse,
): readonly IndirectChartRow[] {
  const rows = diagnosis.indirectTaskResults.flatMap((result): IndirectChartRow[] => {
    const task = context.indirectTasks.find((candidate) => candidate.id === result.indirectTaskId);
    if (!task) return [];
    return [
      {
        indirectTaskId: task.id,
        name: task.name,
        fullTimeEquivalent: result.fullTimeEquivalent,
        systemization: result.systemization,
        isProposalTarget: result.isProposalTarget,
      },
    ];
  });
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => {
      const left = a.row.fullTimeEquivalent;
      const right = b.row.fullTimeEquivalent;
      if (left === right) return a.index - b.index;
      if (left === null) return 1;
      if (right === null) return -1;
      return right - left || a.index - b.index;
    })
    .map(({ row }) => row);
}

/** 区切り。0から上限までを等分する。 */
export function buildAxisTicks(max: number, divisions: number): readonly number[] {
  return Array.from({ length: divisions + 1 }, (_, index) => (max * index) / divisions);
}

/** 提案を、攻めの投資と守りの投資に分ける。表示順は、受け取った順。 */
export function groupProposals(proposals: readonly Proposal[]): {
  readonly offenseInvestment: readonly Proposal[];
  readonly defenseInvestment: readonly Proposal[];
} {
  return {
    offenseInvestment: proposals.filter((proposal) => proposal.kind === "offenseInvestment"),
    defenseInvestment: proposals.filter((proposal) => proposal.kind === "defenseInvestment"),
  };
}

/** 提案の対象を一意に表すID。 */
export function getProposalTargetId(target: ProposalTarget): string {
  return target.type === "process" ? target.processId : target.indirectTaskId;
}

/** 提案が1件もないときの理由の文を、種別の定義の順に並べる。重複した種別は1回だけ出す。 */
export function listNoProposalReasonMessages(reasons: readonly NoProposalReason[]): readonly string[] {
  return NO_PROPOSAL_REASONS.filter((reason) => reasons.includes(reason)).map(
    (reason) => NO_PROPOSAL_REASON_MESSAGES[reason],
  );
}
