/** 検索用の業種。日本標準産業分類の大分類。 */
export type Industry = {
  readonly id: string;
  readonly code: string;
  readonly name: string;
};

/** 事業の型。モノ生産型、モノ仕入販売型など。 */
export type BusinessModel = {
  readonly id: string;
  readonly name: string;
};

export const FORM_GROUPS = ["sales", "contract"] as const;

/** 形態区分。販売形態は sales、受注形態は contract。 */
export type FormGroup = (typeof FORM_GROUPS)[number];

/** 販売形態（店舗、ECモール、独自EC）または受注形態（元請、下請）。 */
export type BusinessForm = {
  readonly id: string;
  readonly formGroup: FormGroup;
  readonly name: string;
};

/** 診断するビジネス。販売形態と受注形態を、それぞれ選ぶかどうかを持つ。 */
export type Business = {
  readonly id: string;
  readonly name: string;
  readonly industryId: string;
  readonly businessModelId: string;
  readonly hasSalesForm: boolean;
  readonly hasContractForm: boolean;
};

/** 事業概要でビジネスを選ぶための選択肢。各一覧は表示順に並ぶ。 */
export type BusinessChoices = {
  readonly industries: readonly Industry[];
  readonly businessModels: readonly BusinessModel[];
  readonly businessForms: readonly BusinessForm[];
  readonly businesses: readonly Business[];
};
