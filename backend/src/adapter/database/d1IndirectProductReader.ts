import { and, asc, eq, isNull } from "drizzle-orm";
import type { IndirectProduct } from "../../domain/products";
import type { IndirectProductReader } from "../../port/indirectProductReader";
import type { Database } from "./database";
import { indirectProduct, indirectProductCategory, product } from "./schema";

/** 診断マスターのD1から、間接部門向けの候補製品を読み取る。 */
export class D1IndirectProductReader implements IndirectProductReader {
  constructor(private readonly db: Database) {}

  listIndirectProducts(): Promise<IndirectProduct[]> {
    return this.db
      .select({
        productId: product.id,
        name: product.name,
        referenceUrl: product.referenceUrl,
        indirectProductCategoryName: indirectProductCategory.name,
        capabilitySummary: indirectProduct.capabilitySummary,
        evidenceUrl: indirectProduct.evidenceUrl,
      })
      .from(indirectProduct)
      .innerJoin(product, eq(indirectProduct.productId, product.id))
      .innerJoin(indirectProductCategory, eq(indirectProduct.indirectProductCategoryId, indirectProductCategory.id))
      .where(
        and(isNull(indirectProduct.deletedAt), isNull(product.deletedAt), isNull(indirectProductCategory.deletedAt)),
      )
      .orderBy(asc(indirectProductCategory.id), asc(product.id));
  }
}
