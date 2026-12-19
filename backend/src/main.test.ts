import { exports } from "cloudflare:workers";
import { beforeEach, describe, expect } from "vitest";
import type { Database } from "./adapter/database/database";
import { business, businessModel, indirectTask, industry, process, stage } from "./adapter/database/schema";
import { createEmptyDiagnosisMasterDatabase } from "./test/database";
import { defineCase } from "./test/defineCase";
import { createTestId } from "./test/testId";

const BUSINESS_MODEL_ID = createTestId(1);
const INDUSTRY_ID = createTestId(2);
const BUSINESS_ID = createTestId(3);
const STAGE_ID = createTestId(4);
const PROCESS_ID = createTestId(5);
const INDIRECT_TASK_ID = createTestId(6);

let db: Database;

beforeEach(async () => {
  db = await createEmptyDiagnosisMasterDatabase();
});

const GET_DIAGNOSIS_INPUT_WHEN = "診断入力 API に、ビジネス『金属加工』を指定して呼び出す";
const DIAGNOSIS_MASTER_REGISTERED = "ビジネス『金属加工』と間接業務『経費精算』が登録されているとき";
const DIAGNOSE_ANSWERS =
  "ビジネス『金属加工』、強み『対応が早い』、専任 2 人で困りごとがない間接業務『経費精算』の回答（システムの割合 0%）";

async function insertBusiness() {
  await db.insert(businessModel).values({ id: BUSINESS_MODEL_ID, name: "モノ生産型", displayOrder: 1 });
  await db.insert(industry).values({ id: INDUSTRY_ID, code: "E", name: "製造業" });
  await db.insert(business).values({
    id: BUSINESS_ID,
    name: "金属加工",
    businessModelId: BUSINESS_MODEL_ID,
    industryId: INDUSTRY_ID,
    displayOrder: 1,
  });
}

async function insertDiagnosisInput() {
  await insertBusiness();
  await db.insert(stage).values({ id: STAGE_ID, number: 8, name: "提供" });
  await db.insert(process).values({
    id: PROCESS_ID,
    businessId: BUSINESS_ID,
    stageId: STAGE_ID,
    name: "切削条件を決める",
    diagnosisType: "value_creation",
    displayOrder: 1,
  });
}

async function insertIndirectTask() {
  await db.insert(indirectTask).values({
    id: INDIRECT_TASK_ID,
    category: "お金",
    name: "経費精算",
    checkContent: "立替の申請、承認、領収書の管理",
    adoptionEaseRank: 3,
    displayOrder: 1,
  });
}

function requestWorker(path: string): Promise<Response> {
  return exports.default.fetch(new Request(`https://example.com${path}`));
}

function postDiagnosis(body: unknown, headers: Record<string, string>): Promise<Response> {
  return exports.default.fetch(
    new Request("https://example.com/api/diagnoses", {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
    }),
  );
}

describe("[本体:事業内容入力:事業概要]ビジネスの選択肢の取得", () => {
  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "業種『製造業』が登録されているとき",
          When: ["ビジネス選択肢 API を呼び出す"],
          Then: "業種の一覧は、コード『E』の業種『製造業』の 1 件になる",
        },
      ],
    },
    async () => {
      await insertBusiness();

      const response = await requestWorker("/api/business-choices");

      expect(((await response.json()) as { industries: unknown[] }).industries).toEqual([
        { id: INDUSTRY_ID, code: "E", name: "製造業" },
      ]);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネスモデル『モノ生産型』が登録されているとき",
          When: ["ビジネス選択肢 API を呼び出す"],
          Then: "ビジネスモデルの一覧は、『モノ生産型』の 1 件になる",
        },
      ],
    },
    async () => {
      await insertBusiness();

      const response = await requestWorker("/api/business-choices");

      expect(((await response.json()) as { businessModels: unknown[] }).businessModels).toEqual([
        { id: BUSINESS_MODEL_ID, name: "モノ生産型" },
      ]);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: "形態が登録されていないとき",
          When: ["ビジネス選択肢 API を呼び出す"],
          Then: "形態の一覧は 0 件になる",
        },
      ],
    },
    async () => {
      await insertBusiness();

      const response = await requestWorker("/api/business-choices");

      expect(((await response.json()) as { businessForms: unknown[] }).businessForms).toEqual([]);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネス『金属加工』が登録されているとき",
          When: ["ビジネス選択肢 API を呼び出す"],
          Then: "ビジネスの一覧は、『金属加工』の 1 件になる",
        },
      ],
    },
    async () => {
      await insertBusiness();

      const response = await requestWorker("/api/business-choices");

      expect(((await response.json()) as { businesses: unknown[] }).businesses).toMatchObject([
        { id: BUSINESS_ID, name: "金属加工" },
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
          When: ["ビジネス選択肢 API を呼び出す"],
          Then: "ビジネス『金属加工』の業種は『製造業』になる",
        },
      ],
    },
    async () => {
      await insertBusiness();

      const response = await requestWorker("/api/business-choices");

      expect(((await response.json()) as { businesses: unknown[] }).businesses).toMatchObject([
        { name: "金属加工", industryId: INDUSTRY_ID },
      ]);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネス『金属加工』がビジネスモデル『モノ生産型』で登録されているとき",
          When: ["ビジネス選択肢 API を呼び出す"],
          Then: "ビジネス『金属加工』のビジネスモデルは『モノ生産型』になる",
        },
      ],
    },
    async () => {
      await insertBusiness();

      const response = await requestWorker("/api/business-choices");

      expect(((await response.json()) as { businesses: unknown[] }).businesses).toMatchObject([
        { name: "金属加工", businessModelId: BUSINESS_MODEL_ID },
      ]);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "販売形態を選ばないビジネス『金属加工』が登録されているとき",
          When: ["ビジネス選択肢 API を呼び出す"],
          Then: "ビジネス『金属加工』は、販売形態を選ばない",
        },
      ],
    },
    async () => {
      await insertBusiness();

      const response = await requestWorker("/api/business-choices");

      expect(((await response.json()) as { businesses: unknown[] }).businesses).toMatchObject([
        { name: "金属加工", hasSalesForm: false },
      ]);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "受注形態を選ばないビジネス『金属加工』が登録されているとき",
          When: ["ビジネス選択肢 API を呼び出す"],
          Then: "ビジネス『金属加工』は、受注形態を選ばない",
        },
      ],
    },
    async () => {
      await insertBusiness();

      const response = await requestWorker("/api/business-choices");

      expect(((await response.json()) as { businesses: unknown[] }).businesses).toMatchObject([
        { name: "金属加工", hasContractForm: false },
      ]);
    },
  );
});

describe("[本体:事業内容入力:事業概要]業務の候補の取得", () => {
  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネス『金属加工』に、工程『提供』の固有プロセス『切削条件を決める』が登録されているとき",
          When: [GET_DIAGNOSIS_INPUT_WHEN],
          Then: "工程の一覧は、番号 8 の工程『提供』の 1 件になる",
        },
      ],
    },
    async () => {
      await insertDiagnosisInput();

      const response = await requestWorker(`/api/businesses/${BUSINESS_ID}/diagnosis-input`);

      expect(((await response.json()) as { stages: unknown[]; processes: unknown[] }).stages).toEqual([
        { id: STAGE_ID, number: 8, name: "提供" },
      ]);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネス『金属加工』に固有プロセス『切削条件を決める』が登録されているとき",
          When: [GET_DIAGNOSIS_INPUT_WHEN],
          Then: "固有プロセスの一覧は、『切削条件を決める』の 1 件になる",
        },
      ],
    },
    async () => {
      await insertDiagnosisInput();

      const response = await requestWorker(`/api/businesses/${BUSINESS_ID}/diagnosis-input`);

      expect(((await response.json()) as { stages: unknown[]; processes: unknown[] }).processes).toMatchObject([
        { id: PROCESS_ID, name: "切削条件を決める" },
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
          When: [GET_DIAGNOSIS_INPUT_WHEN],
          Then: "固有プロセス『切削条件を決める』の工程は『提供』になる",
        },
      ],
    },
    async () => {
      await insertDiagnosisInput();

      const response = await requestWorker(`/api/businesses/${BUSINESS_ID}/diagnosis-input`);

      expect(((await response.json()) as { stages: unknown[]; processes: unknown[] }).processes).toMatchObject([
        { name: "切削条件を決める", stageId: STAGE_ID },
      ]);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネス『金属加工』に、価値創出の固有プロセス『切削条件を決める』が登録されているとき",
          When: [GET_DIAGNOSIS_INPUT_WHEN],
          Then: "固有プロセス『切削条件を決める』の診断区分は価値創出になる",
        },
      ],
    },
    async () => {
      await insertDiagnosisInput();

      const response = await requestWorker(`/api/businesses/${BUSINESS_ID}/diagnosis-input`);

      expect(((await response.json()) as { stages: unknown[]; processes: unknown[] }).processes).toMatchObject([
        { name: "切削条件を決める", diagnosisType: "value_creation" },
      ]);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: "ビジネス『金属加工』の固有プロセス『切削条件を決める』に、適用形態が登録されていないとき",
          When: [GET_DIAGNOSIS_INPUT_WHEN],
          Then: "固有プロセス『切削条件を決める』の適用形態は 0 件になる",
        },
      ],
    },
    async () => {
      await insertDiagnosisInput();

      const response = await requestWorker(`/api/businesses/${BUSINESS_ID}/diagnosis-input`);

      expect(((await response.json()) as { stages: unknown[]; processes: unknown[] }).processes).toMatchObject([
        { name: "切削条件を決める", businessFormIds: [] },
      ]);
    },
  );
});

describe("[本体:事業内容入力:間接部門]間接業務の取得", () => {
  defineCase(
    {
      種別: "インフラ結合テスト",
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
      await insertIndirectTask();

      const response = await requestWorker("/api/indirect-tasks");

      const indirectTasks = ((await response.json()) as { indirectTasks: unknown[] }).indirectTasks;
      expect(indirectTasks).toHaveLength(1);
      expect(indirectTasks).toMatchObject([{ id: INDIRECT_TASK_ID, name: "経費精算" }]);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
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
      await insertIndirectTask();

      const response = await requestWorker("/api/indirect-tasks");

      expect(((await response.json()) as { indirectTasks: unknown[] }).indirectTasks).toMatchObject([
        { name: "経費精算", category: "お金" },
      ]);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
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
      await insertIndirectTask();

      const response = await requestWorker("/api/indirect-tasks");

      expect(((await response.json()) as { indirectTasks: unknown[] }).indirectTasks).toMatchObject([
        { name: "経費精算", checkContent: "立替の申請、承認、領収書の管理" },
      ]);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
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
      await insertIndirectTask();

      const response = await requestWorker("/api/indirect-tasks");

      expect(((await response.json()) as { indirectTasks: unknown[] }).indirectTasks).toMatchObject([
        { name: "経費精算", adoptionEaseRank: 3 },
      ]);
    },
  );
});

describe("[本体:IT導入提案:診断の実行]診断結果の算出", () => {
  const buildDiagnosisRequestBody = () => ({
    businessId: BUSINESS_ID,
    selectedFormIds: [],
    strengths: ["対応が早い"],
    valueCreationProcesses: [],
    laborSavingProcesses: [],
    indirectTasks: [
      {
        indirectTaskId: INDIRECT_TASK_ID,
        issue: { hasIssue: false },
        workload: { dedicatedCount: 2, concurrentCount: null, concurrentTimeSharePercent: null },
        systemization: {
          paperAndVerbalPercent: 100,
          spreadsheetPercent: 0,
          systemPercent: 0,
          usesDataAnalysis: false,
          usesDataLinkage: false,
        },
      },
    ],
  });

  async function insertMaster() {
    await insertBusiness();
    await insertIndirectTask();
  }

  const POST_WITH_ADDRESS = `診断 API に、接続元のアドレスのヘッダー『cf-connecting-ip』に『203.0.113.1』を付け、${DIAGNOSE_ANSWERS}を指定して呼び出す`;

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: DIAGNOSIS_MASTER_REGISTERED,
          When: [POST_WITH_ADDRESS],
          Then: "間接業務『経費精算』の専任換算人数は 2 人になる",
        },
      ],
    },
    async () => {
      await insertMaster();

      const response = await postDiagnosis(buildDiagnosisRequestBody(), { "cf-connecting-ip": "203.0.113.1" });

      expect(await response.json()).toMatchObject({
        indirectTaskResults: [{ indirectTaskId: INDIRECT_TASK_ID, fullTimeEquivalent: 2 }],
      });
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: DIAGNOSIS_MASTER_REGISTERED,
          When: [POST_WITH_ADDRESS],
          Then: "間接業務『経費精算』は提案の対象にならない",
        },
      ],
    },
    async () => {
      await insertMaster();

      const response = await postDiagnosis(buildDiagnosisRequestBody(), { "cf-connecting-ip": "203.0.113.1" });

      expect(await response.json()).toMatchObject({
        indirectTaskResults: [{ indirectTaskId: INDIRECT_TASK_ID, isProposalTarget: false }],
      });
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: DIAGNOSIS_MASTER_REGISTERED,
          When: [POST_WITH_ADDRESS],
          Then: "提案は 0 件になる",
        },
      ],
    },
    async () => {
      await insertMaster();

      const response = await postDiagnosis(buildDiagnosisRequestBody(), { "cf-connecting-ip": "203.0.113.1" });

      expect(await response.json()).toMatchObject({ proposals: [] });
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "異常系",
      観点: ["エッジケース", "回復確認"],
      steps: [
        {
          Given: DIAGNOSIS_MASTER_REGISTERED,
          When: [
            `診断 API に、接続元のアドレスのヘッダー『cf-connecting-ip』を付けずに、${DIAGNOSE_ANSWERS}を指定して呼び出す`,
          ],
          Then: "ステータス 500 のエラーが返る",
        },
        {
          When: [POST_WITH_ADDRESS],
          Then: "提案は 0 件になる",
        },
      ],
    },
    async () => {
      await insertMaster();

      const failed = await postDiagnosis(buildDiagnosisRequestBody(), {});
      expect(failed.status).toBe(500);

      const recovered = await postDiagnosis(buildDiagnosisRequestBody(), { "cf-connecting-ip": "203.0.113.1" });

      expect(await recovered.json()).toMatchObject({ proposals: [] });
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "異常系",
      観点: ["エッジケース"],
      steps: [
        {
          Given: DIAGNOSIS_MASTER_REGISTERED,
          When: [
            `診断 API に、接続元のアドレスのヘッダー『cf-connecting-ip』を付けずに、${DIAGNOSE_ANSWERS}を指定して呼び出す`,
          ],
          Then: "エラー『処理に失敗しました。時間をおいて、もう一度お試しください』が返る",
        },
      ],
    },
    async () => {
      await insertMaster();

      const response = await postDiagnosis(buildDiagnosisRequestBody(), {});

      expect(await response.json()).toMatchObject({
        error: { code: "internal_error", message: "処理に失敗しました。時間をおいて、もう一度お試しください" },
      });
    },
  );
});
