import type { Workload } from "./diagnosisAnswers";

const PERCENT_TOTAL = 100;
const PERCENT_SQUARED = PERCENT_TOTAL * PERCENT_TOTAL;

/** 専任換算人数と、システム未導入分の専任換算人数。 */
export type WorkloadEquivalent = {
  readonly fullTimeEquivalent: number;
  readonly notIntroducedFullTimeEquivalent: number;
};

/**
 * 専任換算人数（専任人数＋兼任人数×時間配分÷100）と、
 * システム未導入分（専任換算人数×(100−システムの割合)÷100）を算定する。
 * 両方の人数が空欄のとき、または兼任人数があって時間配分が空欄のときは、算定できないため undefined。
 */
export function calculateWorkloadEquivalent(workload: Workload, systemPercent: number): WorkloadEquivalent | undefined {
  const { dedicatedCount, concurrentCount, concurrentTimeSharePercent } = workload;
  if (dedicatedCount === undefined && concurrentCount === undefined) return undefined;
  if (concurrentCount !== undefined && concurrentCount > 0 && concurrentTimeSharePercent === undefined) {
    return undefined;
  }
  // 同じ人数の比較を誤差なく行うため、整数で計算してから割る。
  const hundredths = (dedicatedCount ?? 0) * PERCENT_TOTAL + (concurrentCount ?? 0) * (concurrentTimeSharePercent ?? 0);
  return {
    fullTimeEquivalent: hundredths / PERCENT_TOTAL,
    notIntroducedFullTimeEquivalent: (hundredths * (PERCENT_TOTAL - systemPercent)) / PERCENT_SQUARED,
  };
}
