import { OFFENSE_INVESTMENT_MIN_CORENESS } from "./coreness";
import { ISSUE_DEGREE_MAX, type IssueDegree } from "./issueDegree";

export const DEFENSE_INVESTMENT_TARGET_COUNT = 3;

/**
 * 攻めの投資の候補になりうる、価値創出のプロセスの評価。
 * corenessRank は、AI がコア度の高い順に並べたときの順位（小さいほどコア度が高い）。
 */
export type OffenseInvestmentEvaluation = {
  readonly coreness: number;
  readonly corenessRank: number;
};

function compareOffenseInvestmentEvaluations(
  left: OffenseInvestmentEvaluation,
  right: OffenseInvestmentEvaluation,
): number {
  if (left.coreness !== right.coreness) return right.coreness - left.coreness;
  return left.corenessRank - right.corenessRank;
}

/**
 * 攻めの投資の候補を選ぶ。コア度が2点以上の固有プロセスを、コア度の高い順に、
 * 同じコア度のときは AI がコア度の高い順に並べた順に選ぶ。
 */
export function selectOffenseInvestmentTargets<T extends OffenseInvestmentEvaluation>(evaluations: readonly T[]): T[] {
  return evaluations
    .filter(({ coreness }) => coreness >= OFFENSE_INVESTMENT_MIN_CORENESS)
    .sort(compareOffenseInvestmentEvaluations);
}

/**
 * 守りの投資の候補になりうる、省力化の業務の評価。
 * order は、間接業務では導入しやすさの順位（小さいほど導入しやすい）、固有プロセスでは表示順（小さいほど早い）。
 */
export type DefenseInvestmentEvaluation = {
  readonly type: "process" | "indirect_task";
  readonly id: string;
  readonly order: number;
  readonly issueDegree: IssueDegree;
  readonly workloadDegree: number;
  readonly systemPercent: number;
};

const PERCENT_TOTAL = 100;
const ISSUE_DEGREE_WEIGHT = 60;
const WORKLOAD_DEGREE_WEIGHT = 20;
const NOT_INTRODUCED_WEIGHT = 20;

function isDefenseInvestmentCandidate(evaluation: DefenseInvestmentEvaluation): boolean {
  return evaluation.issueDegree > 0 && evaluation.workloadDegree > 0 && evaluation.systemPercent < PERCENT_TOTAL;
}

function calculateDefenseInvestmentPriority(evaluation: DefenseInvestmentEvaluation): number {
  // 同点の比較で丸め誤差を生まないため、100点満点の優先度を100倍した整数で比較する。
  return (
    (evaluation.issueDegree * ISSUE_DEGREE_WEIGHT * PERCENT_TOTAL) / ISSUE_DEGREE_MAX +
    evaluation.workloadDegree * WORKLOAD_DEGREE_WEIGHT +
    (PERCENT_TOTAL - evaluation.systemPercent) * NOT_INTRODUCED_WEIGHT
  );
}

function compareDefenseInvestmentEvaluations(
  left: DefenseInvestmentEvaluation,
  right: DefenseInvestmentEvaluation,
): number {
  const difference = calculateDefenseInvestmentPriority(right) - calculateDefenseInvestmentPriority(left);
  if (difference !== 0) return difference;
  if (left.type !== right.type) return left.type === "indirect_task" ? -1 : 1;
  return left.order - right.order;
}

/** 守りの投資の候補を優先度順に選ぶ。 */
export function selectDefenseInvestmentTargets(
  evaluations: readonly DefenseInvestmentEvaluation[],
): DefenseInvestmentEvaluation[] {
  return evaluations
    .filter(isDefenseInvestmentCandidate)
    .sort(compareDefenseInvestmentEvaluations)
    .slice(0, DEFENSE_INVESTMENT_TARGET_COUNT);
}

/** 提案が1件もないときの理由の種別。 */
export type NoProposalReason =
  | "no_related_process"
  | "no_labor_saving_issue"
  | "labor_saving_systemized"
  | "labor_saving_no_workload";

function listDefenseInvestmentReasons(evaluations: readonly DefenseInvestmentEvaluation[]): NoProposalReason[] {
  const withIssue = evaluations.filter(({ issueDegree }) => issueDegree > 0);
  if (withIssue.length === 0) return ["no_labor_saving_issue"];
  const reasons: NoProposalReason[] = [];
  if (withIssue.some(({ systemPercent }) => systemPercent === PERCENT_TOTAL)) {
    reasons.push("labor_saving_systemized");
  }
  if (withIssue.some(({ workloadDegree }) => workloadDegree === 0)) {
    reasons.push("labor_saving_no_workload");
  }
  return reasons;
}

/**
 * 提案が1件もないときの理由を、攻めの投資と守りの投資の対象の選び方（selectOffenseInvestmentTargets、selectDefenseInvestmentTargets）から導く。
 * 当てはまる種別をすべて返す。提案が1件でもあるときは空にする。
 */
export function listNoProposalReasons(
  offenseInvestmentEvaluations: readonly OffenseInvestmentEvaluation[],
  defenseInvestmentEvaluations: readonly DefenseInvestmentEvaluation[],
): NoProposalReason[] {
  if (
    selectOffenseInvestmentTargets(offenseInvestmentEvaluations).length > 0 ||
    selectDefenseInvestmentTargets(defenseInvestmentEvaluations).length > 0
  ) {
    return [];
  }
  return ["no_related_process", ...listDefenseInvestmentReasons(defenseInvestmentEvaluations)];
}
