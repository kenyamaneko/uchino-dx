import { eq } from "drizzle-orm";
import { beforeEach, describe, expect } from "vitest";
import { createEmptyDiagnosisMasterDatabase } from "../../test/database";
import { defineCase } from "../../test/defineCase";
import { createTestId } from "../../test/testId";
import { D1BusinessProductReader } from "./d1BusinessProductReader";
import type { Database } from "./database";
import { business, businessModel, businessProduct, businessProductEvidenceUrl, industry, product } from "./schema";

const DELETED_AT = "2026-12-01T00:00:00.000Z";
const BUSINESS_ID = createTestId(1);
const OTHER_BUSINESS_ID = createTestId(2);
const PRODUCT_A = createTestId(11);
const PRODUCT_B = createTestId(12);

let db: Database;
let reader: D1BusinessProductReader;

beforeEach(async () => {
  db = await createEmptyDiagnosisMasterDatabase();
  reader = new D1BusinessProductReader(db);
  await db.insert(businessModel).values({ id: createTestId(5), name: "モノ仕入販売型", displayOrder: 1 });
  await db.insert(industry).values({ id: createTestId(6), code: "I", name: "卸売業、小売業" });
  await db.insert(business).values([
    { id: BUSINESS_ID, name: "小売店", businessModelId: createTestId(5), industryId: createTestId(6), displayOrder: 1 },
    {
      id: OTHER_BUSINESS_ID,
      name: "卸売店",
      businessModelId: createTestId(5),
      industryId: createTestId(6),
      displayOrder: 2,
    },
  ]);
  await db.insert(product).values([
    { id: PRODUCT_A, name: "接客支援くん", referenceUrl: "https://example.com/a" },
    { id: PRODUCT_B, name: "予約くん", referenceUrl: "https://example.com/b" },
  ]);
});

describe("[本体:IT導入提案:診断の実行]ビジネスの候補製品の取得", () => {
  const productGiven = "ビジネス『小売店』に製品『接客支援くん』が登録されているとき";
  const WHEN_LIST = "ビジネス『小売店』の候補製品を取得する";

  const insertProduct = () =>
    db
      .insert(businessProduct)
      .values({ businessId: BUSINESS_ID, productId: PRODUCT_A, capabilitySummary: "接客履歴の管理" });

  const insertEvidenceUrl = (productId: string) =>
    db
      .insert(businessProductEvidenceUrl)
      .values({ businessId: BUSINESS_ID, productId, sequenceNumber: 1, url: "https://example.com/evidence" });

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "異常系",
      steps: [
        {
          Given: "ビジネス『小売店』に、根拠URLが登録されていない製品『接客支援くん』が登録されているとき",
          When: [WHEN_LIST],
          Then: "根拠URLが登録されていないことを示すエラーになる",
        },
      ],
    },
    async () => {
      await insertProduct();

      await expect(reader.listBusinessProducts(BUSINESS_ID)).rejects.toThrow("根拠URLが登録されていない");
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネス『小売店』に、参照URL『https://example.com/a』の製品『接客支援くん』が登録されているとき",
          When: [WHEN_LIST],
          Then: "取得した候補製品『接客支援くん』の参照URLは『https://example.com/a』になる",
        },
      ],
    },
    async () => {
      await insertProduct();
      await insertEvidenceUrl(PRODUCT_A);

      const products = await reader.listBusinessProducts(BUSINESS_ID);

      expect(products).toMatchObject([{ name: "接客支援くん", referenceUrl: "https://example.com/a" }]);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネス『小売店』に、主な対応領域『接客履歴の管理』の製品『接客支援くん』が登録されているとき",
          When: [WHEN_LIST],
          Then: "取得した候補製品『接客支援くん』の主な対応領域は『接客履歴の管理』になる",
        },
      ],
    },
    async () => {
      await insertProduct();
      await insertEvidenceUrl(PRODUCT_A);

      const products = await reader.listBusinessProducts(BUSINESS_ID);

      expect(products).toMatchObject([{ name: "接客支援くん", capabilitySummary: "接客履歴の管理" }]);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given:
            "ビジネス『小売店』の製品『接客支援くん』に、連番 2 の根拠URL『https://example.com/evidence/2』と、連番 1 の根拠URL『https://example.com/evidence/1』が登録されているとき",
          When: [WHEN_LIST],
          Then: "取得した候補製品『接客支援くん』の根拠URLは、『https://example.com/evidence/1』『https://example.com/evidence/2』の順になる",
        },
      ],
    },
    async () => {
      await insertProduct();
      await db.insert(businessProductEvidenceUrl).values([
        { businessId: BUSINESS_ID, productId: PRODUCT_A, sequenceNumber: 2, url: "https://example.com/evidence/2" },
        { businessId: BUSINESS_ID, productId: PRODUCT_A, sequenceNumber: 1, url: "https://example.com/evidence/1" },
      ]);

      const products = await reader.listBusinessProducts(BUSINESS_ID);

      expect(products).toMatchObject([
        {
          name: "接客支援くん",
          evidenceUrls: ["https://example.com/evidence/1", "https://example.com/evidence/2"],
        },
      ]);
    },
  );

  const noProductCases = [
    {
      given: "ビジネス『卸売店』だけに、製品『接客支援くん』が登録されているとき",
      arrange: async () => {
        await db
          .insert(businessProduct)
          .values({ businessId: OTHER_BUSINESS_ID, productId: PRODUCT_A, capabilitySummary: "在庫管理" });
      },
    },
    {
      given: "ビジネス『小売店』に製品『接客支援くん』が登録され、製品『接客支援くん』が削除されているとき",
      arrange: async () => {
        await insertProduct();
        await db.update(product).set({ deletedAt: DELETED_AT }).where(eq(product.id, PRODUCT_A));
      },
    },
  ];

  for (const row of noProductCases) {
    defineCase(
      {
        種別: "インフラ結合テスト",
        正常異常: "正常系",
        観点: ["件数・有無"],
        steps: [{ Given: row.given, When: [WHEN_LIST], Then: "候補製品は 0 件になる" }],
      },
      async () => {
        await row.arrange();

        expect(await reader.listBusinessProducts(BUSINESS_ID)).toEqual([]);
      },
    );
  }

  const candidateProductCases = [
    {
      given: productGiven,
      arrange: async () => {
        await insertProduct();
        await insertEvidenceUrl(PRODUCT_A);
      },
    },
    {
      given:
        "ビジネス『小売店』に製品『接客支援くん』と製品『予約くん』が登録され、製品『予約くん』の登録が削除されているとき",
      arrange: async () => {
        await db.insert(businessProduct).values([
          { businessId: BUSINESS_ID, productId: PRODUCT_A, capabilitySummary: "接客履歴の管理" },
          { businessId: BUSINESS_ID, productId: PRODUCT_B, capabilitySummary: "予約の管理", deletedAt: DELETED_AT },
        ]);
        await insertEvidenceUrl(PRODUCT_A);
      },
    },
  ];

  for (const row of candidateProductCases) {
    defineCase(
      {
        種別: "インフラ結合テスト",
        正常異常: "正常系",
        steps: [{ Given: row.given, When: [WHEN_LIST], Then: "取得した候補製品は、製品『接客支援くん』になる" }],
      },
      async () => {
        await row.arrange();

        const products = await reader.listBusinessProducts(BUSINESS_ID);

        expect(products).toMatchObject([{ productId: PRODUCT_A, name: "接客支援くん" }]);
      },
    );
  }

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given:
            "ビジネス『小売店』の製品『接客支援くん』に、根拠URL『https://example.com/evidence/1』と根拠URL『https://example.com/evidence/deleted』が登録され、根拠URL『https://example.com/evidence/deleted』が削除されているとき",
          When: [WHEN_LIST],
          Then: "取得した候補製品『接客支援くん』の根拠URLは、『https://example.com/evidence/1』だけになる",
        },
      ],
    },
    async () => {
      await insertProduct();
      await db.insert(businessProductEvidenceUrl).values([
        { businessId: BUSINESS_ID, productId: PRODUCT_A, sequenceNumber: 1, url: "https://example.com/evidence/1" },
        {
          businessId: BUSINESS_ID,
          productId: PRODUCT_A,
          sequenceNumber: 2,
          url: "https://example.com/evidence/deleted",
          deletedAt: DELETED_AT,
        },
      ]);

      const products = await reader.listBusinessProducts(BUSINESS_ID);

      expect(products).toMatchObject([{ name: "接客支援くん", evidenceUrls: ["https://example.com/evidence/1"] }]);
    },
  );
});
