import type { IssueDegreeScore } from "../domain/issueDegree";

/** 困りごとがある業務の採点に渡す情報。 */
export type IssueScoringTarget = {
  readonly id: string;
  readonly name: string;
  readonly detail: string;
};

/** 困り度合いをAIで採点する。 */
export interface IssueDegreeScorer {
  /** 困りごとがある業務ごとに、1から3の採点結果を返す。 */
  scoreIssueDegrees(targets: readonly IssueScoringTarget[]): Promise<IssueDegreeScore[]>;
}
