import type { Systemization, Workload } from "../domain/diagnosisAnswers";

/** システム化状況のテスト用の値。省略した項目は、システムの割合 0%・データ活用なし。 */
export function createSystemization(overrides: Partial<Systemization> = {}): Systemization {
  return {
    paperAndVerbalPercent: 100,
    spreadsheetPercent: 0,
    systemPercent: 0,
    usesDataAnalysis: false,
    usesDataLinkage: false,
    ...overrides,
  };
}

/** システムの割合（%）から、残りを紙・口頭にしたシステム化状況を作る。 */
export function createSystemizationWithSystemPercent(
  systemPercent: number,
  overrides: Partial<Systemization> = {},
): Systemization {
  return createSystemization({ paperAndVerbalPercent: 100 - systemPercent, systemPercent, ...overrides });
}

/** 専任人数・兼任人数と時間配分のテスト用の値。省略した項目は空欄。 */
export function createWorkload(overrides: Partial<Workload> = {}): Workload {
  return {
    dedicatedCount: undefined,
    concurrentCount: undefined,
    concurrentTimeSharePercent: undefined,
    ...overrides,
  };
}
