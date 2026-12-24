import {
  type DiagnoseResponse,
  type IndirectTaskItem,
  type IssueDegree,
  NO_PROPOSAL_REASONS,
  type NoProposalReason,
  type ProcessItem,
  type Proposal,
  type ProposalTarget,
  type SystemizationResult,
} from "@uchino-dx/api-contract";

const NO_PROPOSAL_REASON_MESSAGES = {
  no_related_process: "強みと関連するプロセスを見つけられませんでした。",
  no_labor_saving_issue: "困りごとのある業務がありませんでした。",
  labor_saving_systemized: "システム化が十分に進んでいて、提案できることがありませんでした。",
  labor_saving_no_workload: "困りごとのある業務の負担の度合いが0でした。",
} as const satisfies Record<NoProposalReason, string>;

/** 診断結果の表示に使う名前。診断を送ったときのビジネス・固有プロセス・間接業務の名前を保持する。 */
export type ReportContext = {
  readonly businessName: string;
  readonly processes: readonly Pick<ProcessItem, "id" | "name" | "diagnosisType">[];
  readonly indirectTasks: readonly Pick<IndirectTaskItem, "id" | "name">[];
};

/** 診断結果。 */
export type StoredDiagnosisResult = {
  readonly response: DiagnoseResponse;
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

/** 間接部門の表の1行。 */
export type IndirectRow = {
  readonly indirectTaskId: string;
  readonly name: string;
  readonly issueDegree: IssueDegree;
  readonly systemization: SystemizationResult;
  readonly isProposalTarget: boolean;
};

/** 間接業務の表の行。診断結果の表示順。 */
export function buildIndirectRows(context: ReportContext, diagnosis: DiagnoseResponse): readonly IndirectRow[] {
  return diagnosis.indirectTaskResults.flatMap((result): IndirectRow[] => {
    const task = context.indirectTasks.find((candidate) => candidate.id === result.indirectTaskId);
    if (!task) return [];
    return [
      {
        indirectTaskId: task.id,
        name: task.name,
        issueDegree: result.issueDegree,
        systemization: result.systemization,
        isProposalTarget: result.isProposalTarget,
      },
    ];
  });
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
