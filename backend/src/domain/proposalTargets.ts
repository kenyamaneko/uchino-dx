import type { IndirectTaskAnswer, LaborSavingProcessAnswer, ValueCreationProcessAnswer } from "./diagnosisAnswers";
import type { Process } from "./diagnosisInput";
import type { IndirectTask } from "./indirectTask";
import type { ProposalTarget } from "./investmentProposal";
import {
  type DefenseInvestmentEvaluation,
  listNoProposalReasons,
  type NoProposalReason,
  selectDefenseInvestmentTargets,
  selectOffenseInvestmentTargets,
} from "./investmentSelection";
import type { WorkloadEquivalent } from "./workload";

/** コア度を採点した、価値創出のプロセスの回答。corenessRank は、AI がコア度の高い順に並べたときの順位（小さいほどコア度が高い）。 */
export type ScoredValueCreationProcess = {
  readonly process: Process;
  readonly answer: ValueCreationProcessAnswer;
  readonly coreness: number;
  readonly corenessRank: number;
};

/** 専任換算人数を算定した、省力化の固有プロセスの回答。order は固有プロセスの表示順。 */
export type EvaluatedLaborSavingProcess = {
  readonly process: Process;
  readonly order: number;
  readonly answer: LaborSavingProcessAnswer;
  readonly equivalent: WorkloadEquivalent | undefined;
};

/** 専任換算人数を算定した、間接業務の回答。 */
export type EvaluatedIndirectTask = {
  readonly indirectTask: IndirectTask;
  readonly answer: IndirectTaskAnswer;
  readonly equivalent: WorkloadEquivalent | undefined;
};

function toLoad(equivalent: WorkloadEquivalent | undefined) {
  return {
    fullTimeEquivalent: equivalent?.fullTimeEquivalent,
    notIntroducedFullTimeEquivalent: equivalent?.notIntroducedFullTimeEquivalent,
  };
}

type ProposalTargetInput = {
  readonly valueCreation: readonly ScoredValueCreationProcess[];
  readonly laborSaving: readonly EvaluatedLaborSavingProcess[];
  readonly indirectTasks: readonly EvaluatedIndirectTask[];
};

function toDefenseInvestmentEvaluations(input: ProposalTargetInput): DefenseInvestmentEvaluation[] {
  return [
    ...input.laborSaving.map(({ process, order, answer, equivalent }) => ({
      type: "process" as const,
      id: process.id,
      order,
      hasIssue: answer.issue.hasIssue,
      notIntroducedFullTimeEquivalent: equivalent?.notIntroducedFullTimeEquivalent,
    })),
    ...input.indirectTasks.map(({ indirectTask, answer, equivalent }) => ({
      type: "indirect_task" as const,
      id: indirectTask.id,
      order: indirectTask.adoptionEaseRank,
      hasIssue: answer.issue.hasIssue,
      notIntroducedFullTimeEquivalent: equivalent?.notIntroducedFullTimeEquivalent,
    })),
  ];
}

/**
 * 提案が1件もないときの理由を返す。提案の対象を選ぶ判定（selectProposalTargets と同じ判定）から導く。
 * 提案の対象が1件でもあるときは空になる。
 */
export function findNoProposalReasons(input: ProposalTargetInput): NoProposalReason[] {
  return listNoProposalReasons(input.valueCreation, toDefenseInvestmentEvaluations(input));
}

/**
 * 提案の対象を選ぶ。攻めの投資の対象（コア度の高い順、同じコア度のときは AI がコア度の高い順に並べた順）を先に、
 * 守りの投資の対象（システム未導入分の専任換算人数の多い順）を後に並べる。
 */
export function selectProposalTargets(input: ProposalTargetInput): ProposalTarget[] {
  const offenseInvestmentTargets: ProposalTarget[] = selectOffenseInvestmentTargets(input.valueCreation).map(
    ({ process, answer, coreness }) => ({
      kind: "offenseInvestment",
      type: "process",
      id: process.id,
      name: process.name,
      coreness,
      answers: answer.answers,
      systemization: answer.systemization,
    }),
  );

  const defenseInvestmentTargets: ProposalTarget[] = [];
  const selected = selectDefenseInvestmentTargets(toDefenseInvestmentEvaluations(input));
  for (const evaluation of selected) {
    if (evaluation.type === "process") {
      const found = input.laborSaving.find(({ process }) => process.id === evaluation.id);
      if (found === undefined) throw new Error(`守りの投資の対象の固有プロセスが見つからない: ${evaluation.id}`);
      defenseInvestmentTargets.push({
        kind: "defenseInvestment",
        type: "process",
        id: found.process.id,
        name: found.process.name,
        issue: found.answer.issue,
        workload: found.answer.workload,
        systemization: found.answer.systemization,
        ...toLoad(found.equivalent),
      });
    } else {
      const found = input.indirectTasks.find(({ indirectTask }) => indirectTask.id === evaluation.id);
      if (found === undefined) throw new Error(`守りの投資の対象の間接業務が見つからない: ${evaluation.id}`);
      defenseInvestmentTargets.push({
        kind: "defenseInvestment",
        type: "indirect_task",
        id: found.indirectTask.id,
        name: found.indirectTask.name,
        checkContent: found.indirectTask.checkContent,
        issue: found.answer.issue,
        workload: found.answer.workload,
        systemization: found.answer.systemization,
        ...toLoad(found.equivalent),
      });
    }
  }
  return [...offenseInvestmentTargets, ...defenseInvestmentTargets];
}
