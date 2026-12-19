import type { Business, BusinessForm, BusinessModel, Industry } from "../domain/businessChoices";

/** ビジネスの検索に使う診断マスターを読み取る。削除済みの行は返さない。 */
export interface BusinessChoicesReader {
  listIndustries(): Promise<Industry[]>;
  listBusinessModels(): Promise<BusinessModel[]>;
  listBusinessForms(): Promise<BusinessForm[]>;
  listBusinesses(): Promise<Business[]>;
}
