import type {
  BusinessChoice,
  BusinessFormChoice,
  FormGroup,
  IndustryChoice,
  ProcessItem,
} from "@uchino-dx/api-contract";
import { normalizeSearchText } from "../utils/text";

/** ビジネスが選択対象とする形態の一覧。販売形態か受注形態のうち、ビジネスが選ぶ区分のもの。 */
export function listNeededForms(
  business: BusinessChoice | undefined,
  forms: readonly BusinessFormChoice[],
): readonly BusinessFormChoice[] {
  if (!business) return [];
  return forms.filter(
    (form) =>
      (form.formGroup === "sales" && business.hasSalesForm) ||
      (form.formGroup === "contract" && business.hasContractForm),
  );
}

/** 必要な形態の区分を、表示順に重複なく並べる。 */
export function listNeededFormGroups(neededForms: readonly BusinessFormChoice[]): readonly FormGroup[] {
  return [...new Set(neededForms.map((form) => form.formGroup))];
}

/**
 * 事業部門の業務の候補。適用形態が紐づかない業務は常に候補にし、紐づく業務は選んだ形態のいずれかに適用されるときだけ候補にする。
 * 形態を選ぶ必要があるのに1つも選んでいないときは、候補を出さない。
 */
export function listCandidateProcesses(
  processes: readonly ProcessItem[],
  neededFormIds: readonly string[],
  selectedFormIds: readonly string[],
): readonly ProcessItem[] {
  const validSelectedFormIds = selectedFormIds.filter((id) => neededFormIds.includes(id));
  if (neededFormIds.length > 0 && validSelectedFormIds.length === 0) return [];
  return processes.filter(
    (process) =>
      process.businessFormIds.length === 0 ||
      process.businessFormIds.some((formId) => validSelectedFormIds.includes(formId)),
  );
}

/** 選択肢1件。value は選択肢のID、label は表示する名前。 */
export type ChoiceOption = {
  readonly value: string;
  readonly label: string;
};

/** 業種の選択肢。 */
export function buildIndustryOptions(industries: readonly IndustryChoice[]): readonly ChoiceOption[] {
  return industries.map((industry) => ({ value: industry.id, label: industry.name }));
}

/**
 * ビジネスの選択肢。業種を選んでいるときはその業種のビジネスだけ、未選択のときは全業種のビジネスを出す。
 * 検索語は全角半角・大文字小文字を区別せず、名前に含まれるものを残す。業種が未選択のときは、検索語を業種の名前にも当てる。
 */
export function filterBusinessOptions(params: {
  readonly businesses: readonly BusinessChoice[];
  readonly industries: readonly IndustryChoice[];
  readonly industryId: string;
  readonly query: string;
}): readonly ChoiceOption[] {
  const industryNameById = new Map(params.industries.map((industry) => [industry.id, industry.name]));
  function getIndustryName(industryId: string): string {
    const name = industryNameById.get(industryId);
    if (name === undefined) throw new Error(`業種の選択肢にない業種のビジネスがある: ${industryId}`);
    return name;
  }
  const query = normalizeSearchText(params.query);
  return params.businesses
    .filter((business) => params.industryId === "" || business.industryId === params.industryId)
    .map((business) => ({
      value: business.id,
      label: params.industryId === "" ? `${business.name} — ${getIndustryName(business.industryId)}` : business.name,
    }))
    .filter((option) => normalizeSearchText(option.label).includes(query));
}
