import type { Workload } from "@uchino-dx/api-contract";
/** 入力欄の文字列のままの専任人数・兼任人数と時間配分。 */
export type WorkloadDraft = {
  readonly dedicated: string;
  readonly concurrent: string;
  readonly concurrentTimeShare: string;
};

/** 何も入力していない専任人数・兼任人数と時間配分。 */
export function createEmptyWorkloadDraft(): WorkloadDraft {
  return { dedicated: "", concurrent: "", concurrentTimeShare: "" };
}

function parseCount(value: string): number | null {
  if (value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : Number.NaN;
}

/** 入力欄の文字列を、空欄を null にした数値にする。数値でない値は NaN のまま残す。 */
export function toWorkload(draft: WorkloadDraft): Workload {
  return {
    dedicatedCount: parseCount(draft.dedicated),
    concurrentCount: parseCount(draft.concurrent),
    concurrentTimeSharePercent: parseCount(draft.concurrentTimeShare),
  };
}
