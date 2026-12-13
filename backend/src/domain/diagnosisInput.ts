/** 工程。工程番号は1から始まる。 */
export type Stage = {
  readonly id: string;
  readonly number: number;
  readonly name: string;
};

export const DIAGNOSIS_TYPES = ["value_creation", "labor_saving"] as const;

/** 診断区分。価値創出は value_creation、省力化は labor_saving。 */
export type DiagnosisType = (typeof DIAGNOSIS_TYPES)[number];

/** ビジネスごとの固有プロセス。適用形態を持たないときは、すべての形態に適用する。 */
export type Process = {
  readonly id: string;
  readonly stageId: string;
  readonly name: string;
  readonly diagnosisType: DiagnosisType;
  readonly businessFormIds: readonly string[];
};

/** 選んだビジネスの診断入力に必要なデータ。工程は工程番号順、固有プロセスは表示順に並ぶ。 */
export type DiagnosisInput = {
  readonly stages: readonly Stage[];
  readonly processes: readonly Process[];
};
