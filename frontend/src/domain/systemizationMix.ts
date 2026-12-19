import { PERCENT_TOTAL, SYSTEM_PERCENT_STEP, type Systemization } from "@uchino-dx/api-contract";
import { assertNever } from "../utils/assertNever";

/** 紙・口頭、Excel・スプレッドシート、システムのうち、どの割合か。 */
export type MixShareKind = "paperAndVerbal" | "spreadsheet" | "system";

/** 割合の2つの境界。0番目は紙・口頭とExcel・スプレッドシートの境界、1番目はExcel・スプレッドシートとシステムの境界。 */
export type MixBoundaryIndex = 0 | 1;

/** 初期のシステム化状況。紙・口頭が100%。 */
export function createInitialSystemization(): Systemization {
  return {
    paperAndVerbalPercent: PERCENT_TOTAL,
    spreadsheetPercent: 0,
    systemPercent: 0,
    usesDataAnalysis: false,
    usesDataLinkage: false,
  };
}

function readBoundaries(systemization: Systemization): readonly [number, number] {
  const first = systemization.paperAndVerbalPercent;
  return [first, first + systemization.spreadsheetPercent];
}

function createFromBoundaries(base: Systemization, first: number, second: number): Systemization {
  const systemPercent = PERCENT_TOTAL - second;
  return {
    paperAndVerbalPercent: first,
    spreadsheetPercent: second - first,
    systemPercent,
    usesDataAnalysis: systemPercent === 0 ? false : base.usesDataAnalysis,
    usesDataLinkage: systemPercent === 0 ? false : base.usesDataLinkage,
  };
}

function roundToStep(value: number): number {
  const rounded = Math.round(value / SYSTEM_PERCENT_STEP) * SYSTEM_PERCENT_STEP;
  return Math.max(0, Math.min(PERCENT_TOTAL, rounded));
}

/** つまみを動かしたときの割合。境界の順序は保つ。 */
export function moveBoundary(systemization: Systemization, index: MixBoundaryIndex, value: number): Systemization {
  const [first, second] = readBoundaries(systemization);
  const moved = roundToStep(value);
  if (index === 0) return createFromBoundaries(systemization, Math.min(moved, second), second);
  return createFromBoundaries(systemization, first, Math.max(moved, first));
}

/** 数値欄に割合を入力したときの割合。10%刻みに丸め、境界の順序を保つ。 */
export function setShare(systemization: Systemization, kind: MixShareKind, value: number): Systemization {
  const [first, second] = readBoundaries(systemization);
  const share = roundToStep(value);
  switch (kind) {
    case "paperAndVerbal":
      return createFromBoundaries(systemization, share, Math.max(share, second));
    case "spreadsheet": {
      const newFirst = Math.min(first, PERCENT_TOTAL - share);
      return createFromBoundaries(systemization, newFirst, newFirst + share);
    }
    case "system": {
      const newSecond = PERCENT_TOTAL - share;
      return createFromBoundaries(systemization, Math.min(first, newSecond), newSecond);
    }
    default:
      return assertNever(kind);
  }
}

/** データ分析・データ連携を選べるか。システムの割合が0%のときは選べない。 */
export function canChooseSystemUsage(systemization: Systemization): boolean {
  return systemization.systemPercent > 0;
}

/** データ分析・データ連携の選択を変える。システムの割合が0%のときは変えない。 */
export function setSystemUsage(
  systemization: Systemization,
  usage: "usesDataAnalysis" | "usesDataLinkage",
  isChecked: boolean,
): Systemization {
  if (!canChooseSystemUsage(systemization)) return systemization;
  return { ...systemization, [usage]: isChecked };
}
