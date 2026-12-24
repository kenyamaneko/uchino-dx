import type { Systemization } from "./diagnosisAnswers";

const PERCENT_TOTAL = 100;
const SYSTEMIZATION_WEIGHT = 60;
const DATA_ANALYSIS_WEIGHT = 20;
const DATA_LINKAGE_WEIGHT = 20;

/** システム化状況の点数（最大100点）。システムの割合に、システム化・分析・連携の配点を掛けて合計する。 */
export function calculateSystemizationScore(systemization: Systemization): number {
  const weight =
    SYSTEMIZATION_WEIGHT +
    Number(systemization.usesDataAnalysis) * DATA_ANALYSIS_WEIGHT +
    Number(systemization.usesDataLinkage) * DATA_LINKAGE_WEIGHT;
  return (systemization.systemPercent * weight) / PERCENT_TOTAL;
}
