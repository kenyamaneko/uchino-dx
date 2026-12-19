import type { BusinessChoices } from "../domain/businessChoices";
import type { BusinessChoicesReader } from "../port/businessChoicesReader";

/** ビジネスの選択肢を取得する。 */
export type GetBusinessChoices = () => Promise<BusinessChoices>;

/** ビジネスの選択肢を取得する操作を、読み取り元を使って組み立てる。 */
export function createGetBusinessChoices(reader: BusinessChoicesReader): GetBusinessChoices {
  return async () => {
    const [industries, businessModels, businessForms, businesses] = await Promise.all([
      reader.listIndustries(),
      reader.listBusinessModels(),
      reader.listBusinessForms(),
      reader.listBusinesses(),
    ]);
    return { industries, businessModels, businessForms, businesses };
  };
}
