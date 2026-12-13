import { and, asc, eq, isNull } from "drizzle-orm";
import type { BusinessProduct } from "../../domain/products";
import type { BusinessProductReader } from "../../port/businessProductReader";
import type { Database } from "./database";
import { businessProduct, businessProductEvidenceUrl, product } from "./schema";

/** 診断マスターのD1から、ビジネス別製品を読み取る。 */
export class D1BusinessProductReader implements BusinessProductReader {
  constructor(private readonly db: Database) {}

  async listBusinessProducts(businessId: string): Promise<BusinessProduct[]> {
    const [productRows, evidenceRows] = await this.db.batch([
      this.db
        .select({
          productId: product.id,
          name: product.name,
          referenceUrl: product.referenceUrl,
          capabilitySummary: businessProduct.capabilitySummary,
        })
        .from(businessProduct)
        .innerJoin(product, eq(businessProduct.productId, product.id))
        .where(
          and(eq(businessProduct.businessId, businessId), isNull(businessProduct.deletedAt), isNull(product.deletedAt)),
        )
        .orderBy(asc(product.id)),
      this.db
        .select({ productId: businessProductEvidenceUrl.productId, url: businessProductEvidenceUrl.url })
        .from(businessProductEvidenceUrl)
        .where(and(eq(businessProductEvidenceUrl.businessId, businessId), isNull(businessProductEvidenceUrl.deletedAt)))
        .orderBy(asc(businessProductEvidenceUrl.productId), asc(businessProductEvidenceUrl.sequenceNumber)),
    ]);
    const evidenceUrlsByProductId = new Map<string, string[]>();
    for (const row of evidenceRows) {
      const urls = evidenceUrlsByProductId.get(row.productId) ?? [];
      urls.push(row.url);
      evidenceUrlsByProductId.set(row.productId, urls);
    }
    return productRows.map((row) => {
      const evidenceUrls = evidenceUrlsByProductId.get(row.productId);
      if (evidenceUrls === undefined) {
        throw new Error(`ビジネス別製品に根拠URLが登録されていない: ${businessId} ${row.productId}`);
      }
      return { ...row, evidenceUrls };
    });
  }
}
