import type { Systemization } from "./diagnosisAnswers";

const PERCENT_PER_SCORE_UNIT = 10;

/** システム化状況の点数（最大30点）。システムの割合（%）÷10 ×（1＋データ分析の有無＋データ連携の有無）。 */
export function calculateSystemizationScore(systemization: Systemization): number {
  const usageCount = Number(systemization.usesDataAnalysis) + Number(systemization.usesDataLinkage);
  return (systemization.systemPercent / PERCENT_PER_SCORE_UNIT) * (1 + usageCount);
}
