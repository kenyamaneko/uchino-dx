import { OFFENSE_INVESTMENT_MIN_CORENESS } from "./coreness";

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
  readonly hasIssue: boolean;
  readonly notIntroducedFullTimeEquivalent: number | undefined;
};

type MeasuredDefenseInvestmentEvaluation = DefenseInvestmentEvaluation & {
  readonly notIntroducedFullTimeEquivalent: number;
};

/** 守りの投資の候補になるかどうか。困りごとがあり、システム未導入分の専任換算人数を算定でき、その人数が0人より多い。 */
function isDefenseInvestmentCandidate(
  evaluation: DefenseInvestmentEvaluation,
): evaluation is MeasuredDefenseInvestmentEvaluation {
  return (
    evaluation.hasIssue &&
    evaluation.notIntroducedFullTimeEquivalent !== undefined &&
    evaluation.notIntroducedFullTimeEquivalent > 0
  );
}

function compareDefenseInvestmentEvaluations(
  left: MeasuredDefenseInvestmentEvaluation,
  right: MeasuredDefenseInvestmentEvaluation,
): number {
  if (left.notIntroducedFullTimeEquivalent !== right.notIntroducedFullTimeEquivalent) {
    return right.notIntroducedFullTimeEquivalent - left.notIntroducedFullTimeEquivalent;
  }
  if (left.type !== right.type) return left.type === "indirect_task" ? -1 : 1;
  return left.order - right.order;
}

/**
 * 守りの投資の候補を選ぶ。困りごとがある業務を、システム未導入分の専任換算人数が多い順に3件。
 * システム未導入分の専任換算人数を算定できない業務と、その人数が0人の業務は選ばない。
 * 同じ人数のときは、間接業務を先にして導入しやすさの順位が小さいものから、固有プロセスどうしは表示順が早いものから選ぶ。
 */
export function selectDefenseInvestmentTargets(
  evaluations: readonly DefenseInvestmentEvaluation[],
): DefenseInvestmentEvaluation[] {
  return evaluations
    .filter(isDefenseInvestmentCandidate)
    .sort(compareDefenseInvestmentEvaluations)
    .slice(0, DEFENSE_INVESTMENT_TARGET_COUNT);
}

/**
 * 提案が1件もないときの理由の種別。
 * 攻めの投資: no_related_process（コア度が2点以上の固有プロセスがない）。
 * 守りの投資: no_labor_saving_issue（困りごとのある業務がない）、
 * labor_saving_systemized（困りごとのある業務のうち、専任換算人数を算定できるものが1件以上あり、算定できるものはすべて、システム未導入分の専任換算人数が0人）、
 * labor_saving_unmeasurable（困りごとのある業務のうち、専任換算人数を算定できないものがある）。
 */
export type NoProposalReason =
  | "no_related_process"
  | "no_labor_saving_issue"
  | "labor_saving_systemized"
  | "labor_saving_unmeasurable";

function listDefenseInvestmentReasons(evaluations: readonly DefenseInvestmentEvaluation[]): NoProposalReason[] {
  const withIssue = evaluations.filter(({ hasIssue }) => hasIssue);
  if (withIssue.length === 0) return ["no_labor_saving_issue"];
  const reasons: NoProposalReason[] = [];
  if (withIssue.some(({ notIntroducedFullTimeEquivalent }) => notIntroducedFullTimeEquivalent === 0)) {
    reasons.push("labor_saving_systemized");
  }
  if (withIssue.some(({ notIntroducedFullTimeEquivalent }) => notIntroducedFullTimeEquivalent === undefined)) {
    reasons.push("labor_saving_unmeasurable");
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
