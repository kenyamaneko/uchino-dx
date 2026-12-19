import type { BusinessProduct } from "../domain/products";

/** ビジネス別製品を読み取る。削除済みの行は返さない。 */
export interface BusinessProductReader {
  /** ビジネス別製品を返す。登録が無いときは空の配列。 */
  listBusinessProducts(businessId: string): Promise<BusinessProduct[]>;
}
