import { eq } from "drizzle-orm";
import { beforeEach, describe, expect } from "vitest";
import { createEmptyDiagnosisMasterDatabase } from "../../test/database";
import { defineCase } from "../../test/defineCase";
import { createTestId } from "../../test/testId";
import { D1IndirectProductReader } from "./d1IndirectProductReader";
import type { Database } from "./database";
import { indirectProduct, indirectProductCategory, product } from "./schema";

const DELETED_AT = "2026-12-01T00:00:00.000Z";
const CATEGORY_EXPENSE = createTestId(1);
const CATEGORY_RECRUIT = createTestId(2);
const PRODUCT_A = createTestId(11);
const PRODUCT_B = createTestId(12);

let db: Database;
let reader: D1IndirectProductReader;

beforeEach(async () => {
  db = await createEmptyDiagnosisMasterDatabase();
  reader = new D1IndirectProductReader(db);
  await db.insert(indirectProductCategory).values([
    { id: CATEGORY_EXPENSE, name: "経費精算" },
    { id: CATEGORY_RECRUIT, name: "採用管理" },
  ]);
  await db.insert(product).values([
    { id: PRODUCT_A, name: "経費精算クラウド", referenceUrl: "https://example.com/a" },
    { id: PRODUCT_B, name: "採用くん", referenceUrl: "https://example.com/b" },
  ]);
});

describe("[本体:IT導入提案:診断の実行]間接部門向け製品の取得", () => {
  const WHEN_LIST = "間接部門向け製品の一覧を取得する";
  const recordGiven = "市場分類『経費精算』の製品『経費精算クラウド』が登録されているとき";

  const insertExpenseProduct = () =>
    db.insert(indirectProduct).values({
      productId: PRODUCT_A,
      indirectProductCategoryId: CATEGORY_EXPENSE,
      capabilitySummary: "経費の申請と承認",
      evidenceUrl: "https://example.com/evidence/a",
    });

  const recordCases = [
    {
      given: "製品『経費精算クラウド』が参照URL『https://example.com/a』で登録されているとき",
      resultText: "取得した間接部門向け製品『経費精算クラウド』の参照URLは、『https://example.com/a』になる",
      expected: { name: "経費精算クラウド", referenceUrl: "https://example.com/a" },
    },
    {
      given: recordGiven,
      resultText: "取得した間接部門向け製品『経費精算クラウド』の市場分類は、『経費精算』になる",
      expected: { name: "経費精算クラウド", indirectProductCategoryName: "経費精算" },
    },
    {
      given: "製品『経費精算クラウド』が主な対応領域『経費の申請と承認』で登録されているとき",
      resultText: "取得した間接部門向け製品『経費精算クラウド』の主な対応領域は、『経費の申請と承認』になる",
      expected: { name: "経費精算クラウド", capabilitySummary: "経費の申請と承認" },
    },
    {
      given: "製品『経費精算クラウド』が根拠URL『https://example.com/evidence/a』で登録されているとき",
      resultText: "取得した間接部門向け製品『経費精算クラウド』の根拠URLは、『https://example.com/evidence/a』になる",
      expected: { name: "経費精算クラウド", evidenceUrl: "https://example.com/evidence/a" },
    },
  ] as const;

  for (const row of recordCases) {
    defineCase(
      {
        種別: "インフラ結合テスト",
        正常異常: "正常系",
        steps: [{ Given: row.given, When: [WHEN_LIST], Then: row.resultText }],
      },
      async () => {
        await insertExpenseProduct();

        const products = await reader.listIndirectProducts();

        expect(products).toMatchObject([row.expected]);
      },
    );
  }

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given:
            "市場分類『経費精算』、市場分類『採用管理』の順に登録され、製品『経費精算クラウド』が市場分類『経費精算』と市場分類『採用管理』の両方に登録されているとき",
          When: [WHEN_LIST],
          Then: "取得した間接部門向け製品の市場分類は、『経費精算』『採用管理』の順になる",
        },
      ],
    },
    async () => {
      await db.insert(indirectProduct).values([
        {
          productId: PRODUCT_A,
          indirectProductCategoryId: CATEGORY_EXPENSE,
          capabilitySummary: "経費の申請と承認",
          evidenceUrl: "https://example.com/evidence/e1",
        },
        {
          productId: PRODUCT_A,
          indirectProductCategoryId: CATEGORY_RECRUIT,
          capabilitySummary: "応募者の管理",
          evidenceUrl: "https://example.com/evidence/e2",
        },
      ]);

      const products = await reader.listIndirectProducts();

      expect(products.map((product) => product.indirectProductCategoryName)).toEqual(["経費精算", "採用管理"]);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given:
            "製品『経費精算クラウド』が市場分類『経費精算』と市場分類『採用管理』に登録され、市場分類『採用管理』の登録が削除されているとき",
          When: [WHEN_LIST],
          Then: "取得した間接部門向け製品の市場分類は、『経費精算』だけになる",
        },
      ],
    },
    async () => {
      await db.insert(indirectProduct).values([
        {
          productId: PRODUCT_A,
          indirectProductCategoryId: CATEGORY_EXPENSE,
          capabilitySummary: "経費の申請と承認",
          evidenceUrl: "https://example.com/evidence/e1",
        },
        {
          productId: PRODUCT_A,
          indirectProductCategoryId: CATEGORY_RECRUIT,
          capabilitySummary: "応募者の管理",
          evidenceUrl: "https://example.com/evidence/e2",
          deletedAt: DELETED_AT,
        },
      ]);

      const products = await reader.listIndirectProducts();

      expect(products.map((product) => product.indirectProductCategoryName)).toEqual(["経費精算"]);
    },
  );

  const insertBothProducts = () =>
    db.insert(indirectProduct).values([
      {
        productId: PRODUCT_A,
        indirectProductCategoryId: CATEGORY_EXPENSE,
        capabilitySummary: "経費の申請と承認",
        evidenceUrl: "https://example.com/evidence/e1",
      },
      {
        productId: PRODUCT_B,
        indirectProductCategoryId: CATEGORY_RECRUIT,
        capabilitySummary: "応募者の管理",
        evidenceUrl: "https://example.com/evidence/e2",
      },
    ]);

  const expenseProductCases = [
    { given: recordGiven, arrange: insertExpenseProduct },
    {
      given:
        "製品『経費精算クラウド』が市場分類『経費精算』に、製品『採用くん』が市場分類『採用管理』に登録され、製品『採用くん』が削除されているとき",
      arrange: async () => {
        await insertBothProducts();
        await db.update(product).set({ deletedAt: DELETED_AT }).where(eq(product.id, PRODUCT_B));
      },
    },
    {
      given:
        "製品『経費精算クラウド』が市場分類『経費精算』に、製品『採用くん』が市場分類『採用管理』に登録され、市場分類『採用管理』が削除されているとき",
      arrange: async () => {
        await insertBothProducts();
        await db
          .update(indirectProductCategory)
          .set({ deletedAt: DELETED_AT })
          .where(eq(indirectProductCategory.id, CATEGORY_RECRUIT));
      },
    },
  ];

  for (const row of expenseProductCases) {
    defineCase(
      {
        種別: "インフラ結合テスト",
        正常異常: "正常系",
        steps: [
          {
            Given: row.given,
            When: [WHEN_LIST],
            Then: "取得した間接部門向け製品は、製品『経費精算クラウド』になる",
          },
        ],
      },
      async () => {
        await row.arrange();

        const products = await reader.listIndirectProducts();

        expect(products).toMatchObject([{ productId: PRODUCT_A, name: "経費精算クラウド" }]);
      },
    );
  }
});
