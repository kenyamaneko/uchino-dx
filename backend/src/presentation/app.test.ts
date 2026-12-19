import { afterEach, beforeEach, describe, expect, vi } from "vitest";
import { defineCase } from "../test/defineCase";
import { createLimitedDiagnosisHarness } from "../test/diagnosisHarness";
import { FakeBusinessChoicesReader, FakeDiagnosisInputReader, FakeIndirectTaskReader } from "../test/fakeReaders";
import { createTestId } from "../test/testId";
import { createGetBusinessChoices } from "../usecase/getBusinessChoices";
import { createGetDiagnosisInput } from "../usecase/getDiagnosisInput";
import { createListIndirectTasks } from "../usecase/listIndirectTasks";
import { createApp } from "./app";

const INDUSTRY_ID = createTestId(1);
const BUSINESS_MODEL_ID = createTestId(2);
const BUSINESS_FORM_ID = createTestId(3);
const BUSINESS_ID = createTestId(4);
const STAGE_ID = createTestId(5);
const PROCESS_ID = createTestId(6);
const INDIRECT_TASK_ID = createTestId(7);
const UNKNOWN_BUSINESS_ID = createTestId(99);

const industries = [{ id: INDUSTRY_ID, code: "I", name: "卸売業、小売業" }];
const businessModels = [{ id: BUSINESS_MODEL_ID, name: "モノ仕入販売型" }];
const businessForms = [{ id: BUSINESS_FORM_ID, formGroup: "sales", name: "店舗" }] as const;
const businesses = [
  {
    id: BUSINESS_ID,
    name: "小売店",
    industryId: INDUSTRY_ID,
    businessModelId: BUSINESS_MODEL_ID,
    hasSalesForm: true,
    hasContractForm: false,
  },
];
const diagnosisInput = {
  stages: [{ id: STAGE_ID, number: 8, name: "提供" }],
  processes: [
    {
      id: PROCESS_ID,
      stageId: STAGE_ID,
      name: "店頭で商品を販売する",
      diagnosisType: "value_creation",
      businessFormIds: [BUSINESS_FORM_ID],
    },
  ],
} as const;
const indirectTasks = [
  {
    id: INDIRECT_TASK_ID,
    category: "お金",
    name: "経費精算",
    checkContent: "立替の申請、承認、領収書の管理",
    adoptionEaseRank: 3,
  },
];

const DATABASE_DOWN = "データベースに接続できないとき";
const UNKNOWN_BUSINESS_NOT_REGISTERED = "ビジネス『金属プレス』が登録されていないとき";
const GET_UNKNOWN_BUSINESS_DIAGNOSIS_INPUT_WHEN = "診断入力 API に、ビジネス『金属プレス』を指定して呼び出す";
const GET_DIAGNOSIS_INPUT_WHEN = "診断入力 API に、ビジネス『小売店』を指定して呼び出す";

let choicesReader: FakeBusinessChoicesReader;
let diagnosisInputReader: FakeDiagnosisInputReader;
let app: ReturnType<typeof createApp>;
let errorLog: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  choicesReader = new FakeBusinessChoicesReader({
    industries,
    businessModels,
    businessForms: [...businessForms],
    businesses,
  });
  diagnosisInputReader = new FakeDiagnosisInputReader(new Map([[BUSINESS_ID, diagnosisInput]]));
  const diagnosisHarness = createLimitedDiagnosisHarness();
  app = createApp({
    getBusinessChoices: createGetBusinessChoices(choicesReader),
    getDiagnosisInput: createGetDiagnosisInput(diagnosisInputReader),
    listIndirectTasks: createListIndirectTasks(new FakeIndirectTaskReader(indirectTasks)),
    generateQuestions: diagnosisHarness.generateQuestions,
    readProcessLinks: diagnosisHarness.readProcessLinks,
    diagnose: diagnosisHarness.diagnose,
    getDailyLimitStatus: diagnosisHarness.getDailyLimitStatus,
  });
  errorLog = vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  errorLog.mockRestore();
});

describe("[本体:事業内容入力:事業概要]ビジネスの選択肢の取得", () => {
  async function getBusinessChoices() {
    const response = await app.request("/api/business-choices");
    return (await response.json()) as Record<string, unknown>;
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "業種『卸売業、小売業』が登録されているとき",
          When: ["ビジネス選択肢 API を呼び出す"],
          Then: "業種の一覧は、コード『I』の業種『卸売業、小売業』の 1 件になる",
        },
      ],
    },
    async () => {
      const body = await getBusinessChoices();

      expect(body.industries).toEqual([{ id: INDUSTRY_ID, code: "I", name: "卸売業、小売業" }]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネスモデル『モノ仕入販売型』が登録されているとき",
          When: ["ビジネス選択肢 API を呼び出す"],
          Then: "ビジネスモデルの一覧は、『モノ仕入販売型』の 1 件になる",
        },
      ],
    },
    async () => {
      const body = await getBusinessChoices();

      expect(body.businessModels).toEqual([{ id: BUSINESS_MODEL_ID, name: "モノ仕入販売型" }]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "販売形態『店舗』が登録されているとき",
          When: ["ビジネス選択肢 API を呼び出す"],
          Then: "形態の一覧は、販売形態『店舗』の 1 件になる",
        },
      ],
    },
    async () => {
      const body = await getBusinessChoices();

      expect(body.businessForms).toEqual([{ id: BUSINESS_FORM_ID, formGroup: "sales", name: "店舗" }]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネス『小売店』が登録されているとき",
          When: ["ビジネス選択肢 API を呼び出す"],
          Then: "ビジネスの一覧は、『小売店』の 1 件になる",
        },
      ],
    },
    async () => {
      const body = await getBusinessChoices();

      expect(body.businesses).toMatchObject([{ id: BUSINESS_ID, name: "小売店" }]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネス『小売店』が業種『卸売業、小売業』で登録されているとき",
          When: ["ビジネス選択肢 API を呼び出す"],
          Then: "ビジネス『小売店』の業種は『卸売業、小売業』になる",
        },
      ],
    },
    async () => {
      const body = await getBusinessChoices();

      expect(body.businesses).toMatchObject([{ name: "小売店", industryId: INDUSTRY_ID }]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネス『小売店』がビジネスモデル『モノ仕入販売型』で登録されているとき",
          When: ["ビジネス選択肢 API を呼び出す"],
          Then: "ビジネス『小売店』のビジネスモデルは『モノ仕入販売型』になる",
        },
      ],
    },
    async () => {
      const body = await getBusinessChoices();

      expect(body.businesses).toMatchObject([{ name: "小売店", businessModelId: BUSINESS_MODEL_ID }]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "販売形態を選ぶビジネス『小売店』が登録されているとき",
          When: ["ビジネス選択肢 API を呼び出す"],
          Then: "ビジネス『小売店』は、販売形態を選ぶ",
        },
      ],
    },
    async () => {
      const body = await getBusinessChoices();

      expect(body.businesses).toMatchObject([{ name: "小売店", hasSalesForm: true }]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "受注形態を選ばないビジネス『小売店』が登録されているとき",
          When: ["ビジネス選択肢 API を呼び出す"],
          Then: "ビジネス『小売店』は、受注形態を選ばない",
        },
      ],
    },
    async () => {
      const body = await getBusinessChoices();

      expect(body.businesses).toMatchObject([{ name: "小売店", hasContractForm: false }]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: DATABASE_DOWN,
          When: ["ビジネス選択肢 API を呼び出す"],
          Then: "ステータス 500 のエラーが返る",
        },
      ],
    },
    async () => {
      choicesReader.isFailing = true;

      const response = await app.request("/api/business-choices");

      expect(response.status).toBe(500);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗", "回復確認"],
      steps: [
        {
          Given: DATABASE_DOWN,
          When: ["ビジネス選択肢 API を呼び出す"],
          Then: "エラー『診断に必要な情報を取得できませんでした。時間をおいて再度お試しください』が返る",
        },
        {
          Given: "業種『卸売業、小売業』が登録され、データベースに接続できるとき",
          When: ["ビジネス選択肢 API を呼び出す"],
          Then: "業種の一覧は、コード『I』の業種『卸売業、小売業』の 1 件になる",
        },
      ],
    },
    async () => {
      choicesReader.isFailing = true;
      const failedResponse = await app.request("/api/business-choices");
      expect(await failedResponse.json()).toEqual({
        error: {
          code: "internal_error",
          message: "診断に必要な情報を取得できませんでした。時間をおいて再度お試しください",
        },
      });

      choicesReader.isFailing = false;
      const recovered = await getBusinessChoices();
      expect(recovered.industries).toEqual([{ id: INDUSTRY_ID, code: "I", name: "卸売業、小売業" }]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: DATABASE_DOWN,
          When: ["ビジネス選択肢 API を呼び出す"],
          Then: "エラーログに、リクエストのパス『/api/business-choices』が出力される",
        },
      ],
    },
    async () => {
      choicesReader.isFailing = true;

      await app.request("/api/business-choices");

      expect(JSON.parse(String(errorLog.mock.calls[0]?.[0]))).toMatchObject({ path: "/api/business-choices" });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: DATABASE_DOWN,
          When: ["ビジネス選択肢 API を呼び出す"],
          Then: "エラーログに、エラーの原因『D1_ERROR: データベースに接続できない』が出力される",
        },
      ],
    },
    async () => {
      choicesReader.isFailing = true;

      await app.request("/api/business-choices");

      expect(JSON.parse(String(errorLog.mock.calls[0]?.[0]))).toMatchObject({
        error: { message: "D1_ERROR: データベースに接続できない" },
      });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: DATABASE_DOWN,
          When: ["ビジネス選択肢 API を呼び出す"],
          Then: "エラーログは 1 件出力される",
        },
      ],
    },
    async () => {
      choicesReader.isFailing = true;

      await app.request("/api/business-choices");

      expect(errorLog.mock.calls).toHaveLength(1);
    },
  );
});

describe("[本体:事業内容入力:事業概要]業務の候補の取得", () => {
  async function getDiagnosisInput() {
    const response = await app.request(`/api/businesses/${BUSINESS_ID}/diagnosis-input`);
    return (await response.json()) as { stages: unknown[]; processes: unknown[] };
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネス『小売店』に、工程『提供』の固有プロセス『店頭で商品を販売する』が登録されているとき",
          When: [GET_DIAGNOSIS_INPUT_WHEN],
          Then: "工程の一覧は、番号 8 の工程『提供』の 1 件になる",
        },
      ],
    },
    async () => {
      const body = await getDiagnosisInput();

      expect(body.stages).toEqual([{ id: STAGE_ID, number: 8, name: "提供" }]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネス『小売店』に固有プロセス『店頭で商品を販売する』が登録されているとき",
          When: [GET_DIAGNOSIS_INPUT_WHEN],
          Then: "固有プロセスの一覧は、『店頭で商品を販売する』の 1 件になる",
        },
      ],
    },
    async () => {
      const body = await getDiagnosisInput();

      expect(body.processes).toMatchObject([{ id: PROCESS_ID, name: "店頭で商品を販売する" }]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネス『小売店』に、工程『提供』の固有プロセス『店頭で商品を販売する』が登録されているとき",
          When: [GET_DIAGNOSIS_INPUT_WHEN],
          Then: "固有プロセス『店頭で商品を販売する』の工程は『提供』になる",
        },
      ],
    },
    async () => {
      const body = await getDiagnosisInput();

      expect(body.processes).toMatchObject([{ name: "店頭で商品を販売する", stageId: STAGE_ID }]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネス『小売店』に、価値創出の固有プロセス『店頭で商品を販売する』が登録されているとき",
          When: [GET_DIAGNOSIS_INPUT_WHEN],
          Then: "固有プロセス『店頭で商品を販売する』の診断区分は価値創出になる",
        },
      ],
    },
    async () => {
      const body = await getDiagnosisInput();

      expect(body.processes).toMatchObject([{ name: "店頭で商品を販売する", diagnosisType: "value_creation" }]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネス『小売店』の固有プロセス『店頭で商品を販売する』に、適用形態『店舗』が登録されているとき",
          When: [GET_DIAGNOSIS_INPUT_WHEN],
          Then: "固有プロセス『店頭で商品を販売する』の適用形態は『店舗』になる",
        },
      ],
    },
    async () => {
      const body = await getDiagnosisInput();

      expect(body.processes).toMatchObject([{ name: "店頭で商品を販売する", businessFormIds: [BUSINESS_FORM_ID] }]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      steps: [
        {
          Given: UNKNOWN_BUSINESS_NOT_REGISTERED,
          When: [GET_UNKNOWN_BUSINESS_DIAGNOSIS_INPUT_WHEN],
          Then: "ステータス 404 のエラーが返る",
        },
      ],
    },
    async () => {
      const response = await app.request(`/api/businesses/${UNKNOWN_BUSINESS_ID}/diagnosis-input`);

      expect(response.status).toBe(404);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["回復確認"],
      steps: [
        {
          Given: UNKNOWN_BUSINESS_NOT_REGISTERED,
          When: [GET_UNKNOWN_BUSINESS_DIAGNOSIS_INPUT_WHEN],
          Then: "エラー『指定したビジネスが見つかりません。事業概要でビジネスを選び直してください』が返る",
        },
        {
          Given: "ビジネス『小売店』に固有プロセス『店頭で商品を販売する』が登録されているとき",
          When: [GET_DIAGNOSIS_INPUT_WHEN],
          Then: "固有プロセスの一覧は、『店頭で商品を販売する』の 1 件になる",
        },
      ],
    },
    async () => {
      const notFoundResponse = await app.request(`/api/businesses/${UNKNOWN_BUSINESS_ID}/diagnosis-input`);
      expect(await notFoundResponse.json()).toEqual({
        error: {
          code: "business_not_found",
          message: "指定したビジネスが見つかりません。事業概要でビジネスを選び直してください",
        },
      });

      const recovered = await getDiagnosisInput();
      expect(recovered.processes).toMatchObject([{ name: "店頭で商品を販売する" }]);
    },
  );
});

describe("[本体:事業内容入力:間接部門]間接業務の取得", () => {
  async function getIndirectTasks() {
    const response = await app.request("/api/indirect-tasks");
    return (await response.json()) as { indirectTasks: unknown[] };
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "間接業務『経費精算』が登録されているとき",
          When: ["間接業務 API を呼び出す"],
          Then: "間接業務の一覧は、『経費精算』の 1 件になる",
        },
      ],
    },
    async () => {
      const body = await getIndirectTasks();

      expect(body.indirectTasks).toMatchObject([{ id: INDIRECT_TASK_ID, name: "経費精算" }]);
      expect(body.indirectTasks).toHaveLength(1);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "区分『お金』の間接業務『経費精算』が登録されているとき",
          When: ["間接業務 API を呼び出す"],
          Then: "間接業務『経費精算』の区分は『お金』になる",
        },
      ],
    },
    async () => {
      const body = await getIndirectTasks();

      expect(body.indirectTasks).toMatchObject([{ name: "経費精算", category: "お金" }]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "確認する内容『立替の申請、承認、領収書の管理』の間接業務『経費精算』が登録されているとき",
          When: ["間接業務 API を呼び出す"],
          Then: "間接業務『経費精算』の確認する内容は『立替の申請、承認、領収書の管理』になる",
        },
      ],
    },
    async () => {
      const body = await getIndirectTasks();

      expect(body.indirectTasks).toMatchObject([{ name: "経費精算", checkContent: "立替の申請、承認、領収書の管理" }]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "導入しやすさの順位 3 の間接業務『経費精算』が登録されているとき",
          When: ["間接業務 API を呼び出す"],
          Then: "間接業務『経費精算』の導入しやすさの順位は 3 になる",
        },
      ],
    },
    async () => {
      const body = await getIndirectTasks();

      expect(body.indirectTasks).toMatchObject([{ name: "経費精算", adoptionEaseRank: 3 }]);
    },
  );
});
