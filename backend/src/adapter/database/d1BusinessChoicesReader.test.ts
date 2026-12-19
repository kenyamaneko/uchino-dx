import { beforeEach, describe, expect } from "vitest";
import { createEmptyDiagnosisMasterDatabase } from "../../test/database";
import { defineCase } from "../../test/defineCase";
import { createTestId } from "../../test/testId";
import { D1BusinessChoicesReader } from "./d1BusinessChoicesReader";
import type { Database } from "./database";
import { business, businessForm, businessModel, industry } from "./schema";

const DELETED_AT = "2026-12-01T00:00:00.000Z";

let db: Database;
let reader: D1BusinessChoicesReader;

beforeEach(async () => {
  db = await createEmptyDiagnosisMasterDatabase();
  reader = new D1BusinessChoicesReader(db);
});

describe("[本体:事業内容入力:事業概要]業種の取得", () => {
  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "業種『農業、林業』が登録され、業種『製造業』が削除されているとき",
          When: ["業種の一覧を取得する"],
          Then: "取得した業種は『農業、林業』だけになる",
        },
      ],
    },
    async () => {
      await db.insert(industry).values([
        { id: createTestId(1), code: "A", name: "農業、林業" },
        { id: createTestId(2), code: "E", name: "製造業", deletedAt: DELETED_AT },
      ]);

      const industries = await reader.listIndustries();

      expect(industries).toEqual([{ id: createTestId(1), code: "A", name: "農業、林業" }]);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given:
            "コード『D』の業種『建設業』、コード『A』の業種『農業、林業』、コード『B』の業種『漁業』が登録されているとき",
          When: ["業種の一覧を取得する"],
          Then: "取得した業種は『農業、林業』『漁業』『建設業』の順になる",
        },
      ],
    },
    async () => {
      await db.insert(industry).values([
        { id: createTestId(1), code: "D", name: "建設業" },
        { id: createTestId(2), code: "A", name: "農業、林業" },
        { id: createTestId(3), code: "B", name: "漁業" },
      ]);

      const industries = await reader.listIndustries();

      expect(industries.map((row) => row.name)).toEqual(["農業、林業", "漁業", "建設業"]);
    },
  );
});

describe("[本体:事業内容入力:事業概要]ビジネスモデルの取得", () => {
  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネスモデル『モノ生産型』が登録され、ビジネスモデル『施設・空間運営型』が削除されているとき",
          When: ["ビジネスモデルの一覧を取得する"],
          Then: "取得したビジネスモデルは『モノ生産型』だけになる",
        },
      ],
    },
    async () => {
      await db.insert(businessModel).values([
        { id: createTestId(1), name: "モノ生産型", displayOrder: 1 },
        { id: createTestId(2), name: "施設・空間運営型", displayOrder: 2, deletedAt: DELETED_AT },
      ]);

      const businessModels = await reader.listBusinessModels();

      expect(businessModels).toEqual([{ id: createTestId(1), name: "モノ生産型" }]);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given:
            "表示順 2 のビジネスモデル『モノ仕入販売型』と、表示順 1 のビジネスモデル『モノ生産型』が登録されているとき",
          When: ["ビジネスモデルの一覧を取得する"],
          Then: "取得したビジネスモデルは『モノ生産型』『モノ仕入販売型』の順になる",
        },
      ],
    },
    async () => {
      await db.insert(businessModel).values([
        { id: createTestId(1), name: "モノ仕入販売型", displayOrder: 2 },
        { id: createTestId(2), name: "モノ生産型", displayOrder: 1 },
      ]);

      const businessModels = await reader.listBusinessModels();

      expect(businessModels.map((row) => row.name)).toEqual(["モノ生産型", "モノ仕入販売型"]);
    },
  );
});

describe("[本体:事業内容入力:事業概要]形態の取得", () => {
  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "販売形態『店舗』と受注形態『元請』が登録され、販売形態『独自EC』が削除されているとき",
          When: ["形態の一覧を取得する"],
          Then: "取得した形態は、販売形態『店舗』と受注形態『元請』になる",
        },
      ],
    },
    async () => {
      await db.insert(businessForm).values([
        { id: createTestId(1), formGroup: "sales", name: "店舗", displayOrder: 1 },
        { id: createTestId(2), formGroup: "contract", name: "元請", displayOrder: 1 },
        { id: createTestId(3), formGroup: "sales", name: "独自EC", displayOrder: 2, deletedAt: DELETED_AT },
      ]);

      const businessForms = await reader.listBusinessForms();

      expect(businessForms).toHaveLength(2);
      expect(businessForms).toEqual(
        expect.arrayContaining([
          { id: createTestId(1), formGroup: "sales", name: "店舗" },
          { id: createTestId(2), formGroup: "contract", name: "元請" },
        ]),
      );
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "表示順 2 の販売形態『ECモール』と表示順 1 の販売形態『店舗』が登録されているとき",
          When: ["形態の一覧を取得する"],
          Then: "取得した形態は『店舗』『ECモール』の順になる",
        },
      ],
    },
    async () => {
      await db.insert(businessForm).values([
        { id: createTestId(1), formGroup: "sales", name: "ECモール", displayOrder: 2 },
        { id: createTestId(2), formGroup: "sales", name: "店舗", displayOrder: 1 },
      ]);

      const businessForms = await reader.listBusinessForms();

      expect(businessForms.map((row) => row.name)).toEqual(["店舗", "ECモール"]);
    },
  );
});

describe("[本体:事業内容入力:事業概要]ビジネスの取得", () => {
  const BUSINESS_MODEL_ID = createTestId(1);
  const INDUSTRY_ID = createTestId(2);

  beforeEach(async () => {
    await db.insert(businessModel).values({ id: BUSINESS_MODEL_ID, name: "モノ生産型", displayOrder: 1 });
    await db.insert(industry).values({ id: INDUSTRY_ID, code: "E", name: "製造業" });
  });

  const onlyMetalWorkingCases = [
    {
      given: "ビジネス『金属加工』が登録され、ビジネス『食品製造』が削除されているとき",
      arrange: async () => {
        await db.insert(business).values([
          {
            id: createTestId(11),
            name: "金属加工",
            businessModelId: BUSINESS_MODEL_ID,
            industryId: INDUSTRY_ID,
            displayOrder: 1,
          },
          {
            id: createTestId(12),
            name: "食品製造",
            businessModelId: BUSINESS_MODEL_ID,
            industryId: INDUSTRY_ID,
            displayOrder: 2,
            deletedAt: DELETED_AT,
          },
        ]);
      },
    },
    {
      given:
        "ビジネス『金属加工』が業種『製造業』で登録され、ビジネス『農園』が削除された業種『農業、林業』で登録されているとき",
      arrange: async () => {
        await db.insert(industry).values({ id: createTestId(3), code: "A", name: "農業、林業", deletedAt: DELETED_AT });
        await db.insert(business).values([
          {
            id: createTestId(11),
            name: "金属加工",
            businessModelId: BUSINESS_MODEL_ID,
            industryId: INDUSTRY_ID,
            displayOrder: 1,
          },
          {
            id: createTestId(12),
            name: "農園",
            businessModelId: BUSINESS_MODEL_ID,
            industryId: createTestId(3),
            displayOrder: 2,
          },
        ]);
      },
    },
    {
      given:
        "ビジネス『金属加工』がビジネスモデル『モノ生産型』で登録され、ビジネス『民泊』が削除されたビジネスモデル『施設・空間運営型』で登録されているとき",
      arrange: async () => {
        await db
          .insert(businessModel)
          .values({ id: createTestId(3), name: "施設・空間運営型", displayOrder: 2, deletedAt: DELETED_AT });
        await db.insert(business).values([
          {
            id: createTestId(11),
            name: "金属加工",
            businessModelId: BUSINESS_MODEL_ID,
            industryId: INDUSTRY_ID,
            displayOrder: 1,
          },
          {
            id: createTestId(12),
            name: "民泊",
            businessModelId: createTestId(3),
            industryId: INDUSTRY_ID,
            displayOrder: 2,
          },
        ]);
      },
    },
  ];

  for (const row of onlyMetalWorkingCases) {
    defineCase(
      {
        種別: "インフラ結合テスト",
        正常異常: "正常系",
        steps: [
          {
            Given: row.given,
            When: ["ビジネスの一覧を取得する"],
            Then: "取得したビジネスは『金属加工』だけになる",
          },
        ],
      },
      async () => {
        await row.arrange();

        const businesses = await reader.listBusinesses();

        expect(businesses.map((item) => item.name)).toEqual(["金属加工"]);
      },
    );
  }

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "表示順 2 のビジネス『金属加工』と、表示順 1 のビジネス『食品製造』が登録されているとき",
          When: ["ビジネスの一覧を取得する"],
          Then: "取得したビジネスは『食品製造』『金属加工』の順になる",
        },
      ],
    },
    async () => {
      await db.insert(business).values([
        {
          id: createTestId(11),
          name: "金属加工",
          businessModelId: BUSINESS_MODEL_ID,
          industryId: INDUSTRY_ID,
          displayOrder: 2,
        },
        {
          id: createTestId(12),
          name: "食品製造",
          businessModelId: BUSINESS_MODEL_ID,
          industryId: INDUSTRY_ID,
          displayOrder: 1,
        },
      ]);

      const businesses = await reader.listBusinesses();

      expect(businesses.map((row) => row.name)).toEqual(["食品製造", "金属加工"]);
    },
  );

  const insertMetalWorking = () =>
    db.insert(business).values({
      id: createTestId(11),
      name: "金属加工",
      businessModelId: BUSINESS_MODEL_ID,
      industryId: INDUSTRY_ID,
      displayOrder: 1,
    });

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネス『金属加工』がビジネスモデル『モノ生産型』で登録されているとき",
          When: ["ビジネスの一覧を取得する"],
          Then: "取得したビジネス『金属加工』のビジネスモデルは『モノ生産型』になる",
        },
      ],
    },
    async () => {
      await insertMetalWorking();

      const businesses = await reader.listBusinesses();

      expect(businesses).toMatchObject([
        { id: createTestId(11), name: "金属加工", businessModelId: BUSINESS_MODEL_ID },
      ]);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネス『金属加工』が業種『製造業』で登録されているとき",
          When: ["ビジネスの一覧を取得する"],
          Then: "取得したビジネス『金属加工』の業種は『製造業』になる",
        },
      ],
    },
    async () => {
      await insertMetalWorking();

      const businesses = await reader.listBusinesses();

      expect(businesses).toMatchObject([{ id: createTestId(11), name: "金属加工", industryId: INDUSTRY_ID }]);
    },
  );

  const salesFormCases = [
    {
      given: "販売形態を選ぶビジネス『小売店』が登録されているとき",
      name: "小売店",
      hasSalesForm: 1,
      hasContractForm: 0,
      resultText: "取得したビジネス『小売店』は、販売形態を選ぶ",
      expected: true,
    },
    {
      given: "販売形態を選ばないビジネス『住宅建築』が登録されているとき",
      name: "住宅建築",
      hasSalesForm: 0,
      hasContractForm: 1,
      resultText: "取得したビジネス『住宅建築』は、販売形態を選ばない",
      expected: false,
    },
  ] as const;

  for (const row of salesFormCases) {
    defineCase(
      {
        種別: "インフラ結合テスト",
        正常異常: "正常系",
        観点: ["同値分割"],
        steps: [{ Given: row.given, When: ["ビジネスの一覧を取得する"], Then: row.resultText }],
      },
      async () => {
        await db.insert(business).values({
          id: createTestId(11),
          name: row.name,
          businessModelId: BUSINESS_MODEL_ID,
          industryId: INDUSTRY_ID,
          hasSalesForm: row.hasSalesForm,
          hasContractForm: row.hasContractForm,
          displayOrder: 1,
        });

        const businesses = await reader.listBusinesses();

        expect(businesses).toMatchObject([{ name: row.name, hasSalesForm: row.expected }]);
      },
    );
  }

  const contractFormCases = [
    {
      given: "受注形態を選ぶビジネス『住宅建築』が登録されているとき",
      name: "住宅建築",
      hasSalesForm: 0,
      hasContractForm: 1,
      resultText: "取得したビジネス『住宅建築』は、受注形態を選ぶ",
      expected: true,
    },
    {
      given: "受注形態を選ばないビジネス『小売店』が登録されているとき",
      name: "小売店",
      hasSalesForm: 1,
      hasContractForm: 0,
      resultText: "取得したビジネス『小売店』は、受注形態を選ばない",
      expected: false,
    },
  ] as const;

  for (const row of contractFormCases) {
    defineCase(
      {
        種別: "インフラ結合テスト",
        正常異常: "正常系",
        観点: ["同値分割"],
        steps: [{ Given: row.given, When: ["ビジネスの一覧を取得する"], Then: row.resultText }],
      },
      async () => {
        await db.insert(business).values({
          id: createTestId(11),
          name: row.name,
          businessModelId: BUSINESS_MODEL_ID,
          industryId: INDUSTRY_ID,
          hasSalesForm: row.hasSalesForm,
          hasContractForm: row.hasContractForm,
          displayOrder: 1,
        });

        const businesses = await reader.listBusinesses();

        expect(businesses).toMatchObject([{ name: row.name, hasContractForm: row.expected }]);
      },
    );
  }
});
