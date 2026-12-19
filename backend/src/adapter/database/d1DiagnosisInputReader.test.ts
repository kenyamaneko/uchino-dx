import { eq } from "drizzle-orm";
import { beforeEach, describe, expect } from "vitest";
import { createEmptyDiagnosisMasterDatabase } from "../../test/database";
import { defineCase } from "../../test/defineCase";
import { createTestId } from "../../test/testId";
import { D1DiagnosisInputReader } from "./d1DiagnosisInputReader";
import type { Database } from "./database";
import { business, businessForm, businessModel, industry, process, processForm, stage } from "./schema";

const DELETED_AT = "2026-12-01T00:00:00.000Z";
const BUSINESS_MODEL_ID = createTestId(1);
const INDUSTRY_ID = createTestId(2);
const BUSINESS_ID = createTestId(3);
const OTHER_BUSINESS_ID = createTestId(4);
const ORDER_STAGE_ID = createTestId(6);
const DELIVERY_STAGE_ID = createTestId(5);

let db: Database;
let reader: D1DiagnosisInputReader;

beforeEach(async () => {
  db = await createEmptyDiagnosisMasterDatabase();
  reader = new D1DiagnosisInputReader(db);
  await db.insert(businessModel).values({ id: BUSINESS_MODEL_ID, name: "モノ生産型", displayOrder: 1 });
  await db.insert(industry).values({ id: INDUSTRY_ID, code: "E", name: "製造業" });
  await db.insert(business).values([
    { id: BUSINESS_ID, name: "金属加工", businessModelId: BUSINESS_MODEL_ID, industryId: INDUSTRY_ID, displayOrder: 1 },
    {
      id: OTHER_BUSINESS_ID,
      name: "食品製造",
      businessModelId: BUSINESS_MODEL_ID,
      industryId: INDUSTRY_ID,
      displayOrder: 2,
    },
  ]);
  await db.insert(stage).values([
    { id: DELIVERY_STAGE_ID, number: 8, name: "提供" },
    { id: ORDER_STAGE_ID, number: 6, name: "受注・契約" },
  ]);
});

const WHEN_FIND = "ビジネス『金属加工』のIDを指定して診断入力を取得する";

describe("[本体:事業内容入力:事業概要]業務の候補の取得", () => {
  const notFoundCases = [
    {
      given: "ビジネス『金属プレス』が登録されていないとき",
      arrange: async () => {},
    },
    {
      given: "ビジネス『金属プレス』が削除されているとき",
      arrange: async () => {
        await db.insert(business).values({
          id: createTestId(7),
          name: "金属プレス",
          businessModelId: BUSINESS_MODEL_ID,
          industryId: INDUSTRY_ID,
          displayOrder: 3,
          deletedAt: DELETED_AT,
        });
      },
    },
  ];

  for (const row of notFoundCases) {
    defineCase(
      {
        種別: "インフラ結合テスト",
        正常異常: "異常系",
        steps: [
          {
            Given: row.given,
            When: ["ビジネス『金属プレス』のIDを指定して診断入力を取得する"],
            Then: "診断入力は見つからない",
          },
        ],
      },
      async () => {
        await row.arrange();

        const diagnosisInput = await reader.findDiagnosisInput(createTestId(7));

        expect(diagnosisInput).toBeUndefined();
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
          Given: "ビジネス『金属加工』に固有プロセスが無いとき",
          When: [WHEN_FIND],
          Then: "取得した固有プロセスは空になる",
        },
      ],
    },
    async () => {
      const diagnosisInput = await reader.findDiagnosisInput(BUSINESS_ID);

      expect(diagnosisInput?.processes).toEqual([]);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "番号 8 の工程『提供』と、番号 6 の工程『受注・契約』が登録されているとき",
          When: [WHEN_FIND],
          Then: "取得した工程は、番号 6 の工程『受注・契約』、番号 8 の工程『提供』の順になる",
        },
      ],
    },
    async () => {
      const diagnosisInput = await reader.findDiagnosisInput(BUSINESS_ID);

      expect(diagnosisInput?.stages).toEqual([
        { id: ORDER_STAGE_ID, number: 6, name: "受注・契約" },
        { id: DELIVERY_STAGE_ID, number: 8, name: "提供" },
      ]);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given:
            "番号 8 の工程『提供』、番号 6 の工程『受注・契約』、番号 9 の工程『例外対応』が登録され、工程『例外対応』が削除されているとき",
          When: [WHEN_FIND],
          Then: "取得した工程は、『受注・契約』と『提供』だけになる",
        },
      ],
    },
    async () => {
      await db.insert(stage).values({ id: createTestId(8), number: 9, name: "例外対応", deletedAt: DELETED_AT });

      const diagnosisInput = await reader.findDiagnosisInput(BUSINESS_ID);

      expect(diagnosisInput?.stages.map((row) => row.name)).toEqual(["受注・契約", "提供"]);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given:
            "ビジネス『金属加工』に、表示順 2 の固有プロセス『切削条件を決める』と、表示順 1 の固有プロセス『受注を登録する』が登録されているとき",
          When: [WHEN_FIND],
          Then: "取得した固有プロセスは、『受注を登録する』『切削条件を決める』の順になる",
        },
      ],
    },
    async () => {
      await db.insert(process).values([
        {
          id: createTestId(11),
          businessId: BUSINESS_ID,
          stageId: DELIVERY_STAGE_ID,
          name: "切削条件を決める",
          diagnosisType: "value_creation",
          displayOrder: 2,
        },
        {
          id: createTestId(12),
          businessId: BUSINESS_ID,
          stageId: ORDER_STAGE_ID,
          name: "受注を登録する",
          diagnosisType: "labor_saving",
          displayOrder: 1,
        },
      ]);

      const diagnosisInput = await reader.findDiagnosisInput(BUSINESS_ID);

      expect(diagnosisInput?.processes.map((row) => [row.id, row.name])).toEqual([
        [createTestId(12), "受注を登録する"],
        [createTestId(11), "切削条件を決める"],
      ]);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネス『金属加工』に、工程『提供』の固有プロセス『切削条件を決める』が登録されているとき",
          When: [WHEN_FIND],
          Then: "取得した固有プロセス『切削条件を決める』の工程は、『提供』になる",
        },
      ],
    },
    async () => {
      await db.insert(process).values({
        id: createTestId(11),
        businessId: BUSINESS_ID,
        stageId: DELIVERY_STAGE_ID,
        name: "切削条件を決める",
        diagnosisType: "value_creation",
        displayOrder: 1,
      });

      const diagnosisInput = await reader.findDiagnosisInput(BUSINESS_ID);

      expect(diagnosisInput?.processes).toMatchObject([{ name: "切削条件を決める", stageId: DELIVERY_STAGE_ID }]);
    },
  );

  const diagnosisTypeCases = [
    {
      given: "ビジネス『金属加工』に、価値創出の固有プロセス『切削条件を決める』が登録されているとき",
      name: "切削条件を決める",
      diagnosisType: "value_creation",
      resultText: "取得した固有プロセス『切削条件を決める』の診断区分は、価値創出になる",
    },
    {
      given: "ビジネス『金属加工』に、省力化の固有プロセス『受注を登録する』が登録されているとき",
      name: "受注を登録する",
      diagnosisType: "labor_saving",
      resultText: "取得した固有プロセス『受注を登録する』の診断区分は、省力化になる",
    },
  ] as const;

  for (const row of diagnosisTypeCases) {
    defineCase(
      {
        種別: "インフラ結合テスト",
        正常異常: "正常系",
        観点: ["同値分割"],
        steps: [{ Given: row.given, When: [WHEN_FIND], Then: row.resultText }],
      },
      async () => {
        await db.insert(process).values({
          id: createTestId(11),
          businessId: BUSINESS_ID,
          stageId: ORDER_STAGE_ID,
          name: row.name,
          diagnosisType: row.diagnosisType,
          displayOrder: 1,
        });

        const diagnosisInput = await reader.findDiagnosisInput(BUSINESS_ID);

        expect(diagnosisInput?.processes).toMatchObject([{ name: row.name, diagnosisType: row.diagnosisType }]);
      },
    );
  }

  const onlyOrderRegistrationCases = [
    {
      given:
        "ビジネス『金属加工』に固有プロセス『受注を登録する』が登録され、ビジネス『食品製造』に固有プロセス『仕込みをする』が登録されているとき",
      arrange: async () => {
        await db.insert(process).values([
          {
            id: createTestId(11),
            businessId: BUSINESS_ID,
            stageId: ORDER_STAGE_ID,
            name: "受注を登録する",
            diagnosisType: "labor_saving",
            displayOrder: 1,
          },
          {
            id: createTestId(12),
            businessId: OTHER_BUSINESS_ID,
            stageId: DELIVERY_STAGE_ID,
            name: "仕込みをする",
            diagnosisType: "value_creation",
            displayOrder: 1,
          },
        ]);
      },
    },
    {
      given:
        "ビジネス『金属加工』に固有プロセス『受注を登録する』と固有プロセス『見積を作る』が登録され、固有プロセス『見積を作る』が削除されているとき",
      arrange: async () => {
        await db.insert(process).values([
          {
            id: createTestId(11),
            businessId: BUSINESS_ID,
            stageId: ORDER_STAGE_ID,
            name: "受注を登録する",
            diagnosisType: "labor_saving",
            displayOrder: 1,
          },
          {
            id: createTestId(12),
            businessId: BUSINESS_ID,
            stageId: ORDER_STAGE_ID,
            name: "見積を作る",
            diagnosisType: "value_creation",
            displayOrder: 2,
            deletedAt: DELETED_AT,
          },
        ]);
      },
    },
    {
      given:
        "ビジネス『金属加工』に、工程『受注・契約』の固有プロセス『受注を登録する』と、工程『例外対応』の固有プロセス『例外を連絡する』が登録され、工程『例外対応』が削除されているとき",
      arrange: async () => {
        await db.insert(stage).values({ id: createTestId(8), number: 9, name: "例外対応", deletedAt: DELETED_AT });
        await db.insert(process).values([
          {
            id: createTestId(11),
            businessId: BUSINESS_ID,
            stageId: ORDER_STAGE_ID,
            name: "受注を登録する",
            diagnosisType: "labor_saving",
            displayOrder: 1,
          },
          {
            id: createTestId(12),
            businessId: BUSINESS_ID,
            stageId: createTestId(8),
            name: "例外を連絡する",
            diagnosisType: "labor_saving",
            displayOrder: 2,
          },
        ]);
      },
    },
  ];

  for (const row of onlyOrderRegistrationCases) {
    defineCase(
      {
        種別: "インフラ結合テスト",
        正常異常: "正常系",
        steps: [
          {
            Given: row.given,
            When: [WHEN_FIND],
            Then: "取得した固有プロセスは、『受注を登録する』だけになる",
          },
        ],
      },
      async () => {
        await row.arrange();

        const diagnosisInput = await reader.findDiagnosisInput(BUSINESS_ID);

        expect(diagnosisInput?.processes.map((item) => item.name)).toEqual(["受注を登録する"]);
      },
    );
  }
});

describe("[本体:事業内容入力:事業概要]固有プロセスの適用形態の取得", () => {
  const SALES_STORE_FORM_ID = createTestId(23);
  const SALES_MALL_FORM_ID = createTestId(22);
  const SALES_OWN_EC_FORM_ID = createTestId(21);
  const PROCESS_ID = createTestId(31);

  beforeEach(async () => {
    await db.insert(businessForm).values([
      { id: SALES_OWN_EC_FORM_ID, formGroup: "sales", name: "独自EC", displayOrder: 3 },
      { id: SALES_MALL_FORM_ID, formGroup: "sales", name: "ECモール", displayOrder: 2 },
      { id: SALES_STORE_FORM_ID, formGroup: "sales", name: "店舗", displayOrder: 1 },
    ]);
    await db.insert(process).values({
      id: PROCESS_ID,
      businessId: BUSINESS_ID,
      stageId: ORDER_STAGE_ID,
      name: "受注を登録する",
      diagnosisType: "labor_saving",
      displayOrder: 1,
    });
  });

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given:
            "表示順 3 の販売形態『独自EC』と表示順 1 の販売形態『店舗』が、ビジネス『金属加工』の固有プロセス『受注を登録する』の適用形態として登録されているとき",
          When: [WHEN_FIND],
          Then: "取得した固有プロセス『受注を登録する』の適用形態は、『店舗』『独自EC』の順になる",
        },
      ],
    },
    async () => {
      await db.insert(processForm).values([
        { processId: PROCESS_ID, businessFormId: SALES_OWN_EC_FORM_ID },
        { processId: PROCESS_ID, businessFormId: SALES_STORE_FORM_ID },
      ]);

      const diagnosisInput = await reader.findDiagnosisInput(BUSINESS_ID);

      expect(diagnosisInput?.processes[0]?.businessFormIds).toEqual([SALES_STORE_FORM_ID, SALES_OWN_EC_FORM_ID]);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: "ビジネス『金属加工』の固有プロセス『受注を登録する』に、適用形態が登録されていないとき",
          When: [WHEN_FIND],
          Then: "取得した固有プロセス『受注を登録する』の適用形態は空になる",
        },
      ],
    },
    async () => {
      const diagnosisInput = await reader.findDiagnosisInput(BUSINESS_ID);

      expect(diagnosisInput?.processes[0]?.businessFormIds).toEqual([]);
    },
  );

  const onlyStoreFormCases = [
    {
      given:
        "ビジネス『金属加工』の固有プロセス『受注を登録する』に、適用形態『店舗』と適用形態『ECモール』が登録され、適用形態『ECモール』が削除されているとき",
      arrange: async () => {
        await db.insert(processForm).values([
          { processId: PROCESS_ID, businessFormId: SALES_STORE_FORM_ID },
          { processId: PROCESS_ID, businessFormId: SALES_MALL_FORM_ID, deletedAt: DELETED_AT },
        ]);
      },
    },
    {
      given:
        "ビジネス『金属加工』の固有プロセス『受注を登録する』に、適用形態『店舗』と適用形態『ECモール』が登録され、形態『ECモール』が削除されているとき",
      arrange: async () => {
        await db.insert(processForm).values([
          { processId: PROCESS_ID, businessFormId: SALES_STORE_FORM_ID },
          { processId: PROCESS_ID, businessFormId: SALES_MALL_FORM_ID },
        ]);
        await db.update(businessForm).set({ deletedAt: DELETED_AT }).where(eq(businessForm.id, SALES_MALL_FORM_ID));
      },
    },
  ];

  for (const row of onlyStoreFormCases) {
    defineCase(
      {
        種別: "インフラ結合テスト",
        正常異常: "正常系",
        steps: [
          {
            Given: row.given,
            When: [WHEN_FIND],
            Then: "取得した固有プロセス『受注を登録する』の適用形態は、『店舗』だけになる",
          },
        ],
      },
      async () => {
        await row.arrange();

        const diagnosisInput = await reader.findDiagnosisInput(BUSINESS_ID);

        expect(diagnosisInput?.processes[0]?.businessFormIds).toEqual([SALES_STORE_FORM_ID]);
      },
    );
  }

  const noProcessCases = [
    {
      given:
        "ビジネス『金属加工』の固有プロセス『受注を登録する』に、削除された適用形態『店舗』と、削除された適用形態『ECモール』が登録されているとき",
      arrange: async () => {
        await db.insert(processForm).values([
          { processId: PROCESS_ID, businessFormId: SALES_STORE_FORM_ID, deletedAt: DELETED_AT },
          { processId: PROCESS_ID, businessFormId: SALES_MALL_FORM_ID, deletedAt: DELETED_AT },
        ]);
      },
    },
    {
      given:
        "ビジネス『金属加工』の固有プロセス『受注を登録する』に、適用形態『店舗』と適用形態『ECモール』が登録され、形態『店舗』と形態『ECモール』が削除されているとき",
      arrange: async () => {
        await db.insert(processForm).values([
          { processId: PROCESS_ID, businessFormId: SALES_STORE_FORM_ID },
          { processId: PROCESS_ID, businessFormId: SALES_MALL_FORM_ID },
        ]);
        await db.update(businessForm).set({ deletedAt: DELETED_AT }).where(eq(businessForm.id, SALES_STORE_FORM_ID));
        await db.update(businessForm).set({ deletedAt: DELETED_AT }).where(eq(businessForm.id, SALES_MALL_FORM_ID));
      },
    },
  ];

  for (const row of noProcessCases) {
    defineCase(
      {
        種別: "インフラ結合テスト",
        正常異常: "正常系",
        steps: [{ Given: row.given, When: [WHEN_FIND], Then: "取得した固有プロセスは空になる" }],
      },
      async () => {
        await row.arrange();

        const diagnosisInput = await reader.findDiagnosisInput(BUSINESS_ID);

        expect(diagnosisInput?.processes).toEqual([]);
      },
    );
  }
});
