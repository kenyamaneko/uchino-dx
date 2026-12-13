/** 形態区分。販売形態は sales、受注形態は contract。 */
export type FormGroup = "sales" | "contract";

/** 診断区分。価値創出は value_creation、省力化は labor_saving。 */
export type DiagnosisType = "value_creation" | "labor_saving";

/** 業種の選択肢。 */
export type IndustryChoice = {
  readonly id: string;
  readonly code: string;
  readonly name: string;
};

/** ビジネスモデルの選択肢。 */
export type BusinessModelChoice = {
  readonly id: string;
  readonly name: string;
};

/** 形態の選択肢。 */
export type BusinessFormChoice = {
  readonly id: string;
  readonly formGroup: FormGroup;
  readonly name: string;
};

/** ビジネスの選択肢。販売形態と受注形態のどちらを選べるかを持つ。 */
export type BusinessChoice = {
  readonly id: string;
  readonly name: string;
  readonly industryId: string;
  readonly businessModelId: string;
  readonly hasSalesForm: boolean;
  readonly hasContractForm: boolean;
};

/** ビジネスの選択肢の取得 API の応答。各一覧は表示順。 */
export type BusinessChoicesResponse = {
  readonly industries: readonly IndustryChoice[];
  readonly businessModels: readonly BusinessModelChoice[];
  readonly businessForms: readonly BusinessFormChoice[];
  readonly businesses: readonly BusinessChoice[];
};

/** 工程。number は工程番号。 */
export type StageItem = {
  readonly id: string;
  readonly number: number;
  readonly name: string;
};

/** 固有プロセス。businessFormIds が空のときは、すべての形態に適用する。 */
export type ProcessItem = {
  readonly id: string;
  readonly stageId: string;
  readonly name: string;
  readonly diagnosisType: DiagnosisType;
  readonly businessFormIds: readonly string[];
};

/** 診断入力の取得 API の応答。工程は工程番号順、固有プロセスは表示順。 */
export type DiagnosisInputResponse = {
  readonly stages: readonly StageItem[];
  readonly processes: readonly ProcessItem[];
};

/** 間接業務。adoptionEaseRank は導入しやすさの順位（小さいほど導入しやすい）。 */
export type IndirectTaskItem = {
  readonly id: string;
  readonly category: string;
  readonly name: string;
  readonly checkContent: string;
  readonly adoptionEaseRank: number;
};

/** 間接業務の取得 API の応答。表示順。 */
export type IndirectTasksResponse = {
  readonly indirectTasks: readonly IndirectTaskItem[];
};
