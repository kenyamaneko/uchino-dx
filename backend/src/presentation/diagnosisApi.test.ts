import type { DiagnoseResponse } from "@uchino-dx/api-contract";
import { afterEach, beforeEach, describe, expect, vi } from "vitest";
import type { Workload } from "../domain/diagnosisAnswers";
import { AiUnavailableError } from "../domain/errors";
import { createSystemizationWithSystemPercent } from "../test/answerFixtures";
import { defineCase } from "../test/defineCase";
import {
  createIndirectTaskAnswer,
  createLaborSavingAnswer,
  createLimitedDiagnosisHarness,
  createValueCreationAnswer,
  MASTER_IDS,
  TEST_DAILY_LIMITS,
} from "../test/diagnosisHarness";
import { FixedClock } from "../test/fakeAi";
import { FakeIndirectTaskReader } from "../test/fakeReaders";
import { BUSINESS_PRODUCT_ID, createProposalText } from "../test/proposalFixtures";
import { createGetBusinessChoices } from "../usecase/getBusinessChoices";
import { createGetDiagnosisInput } from "../usecase/getDiagnosisInput";
import { createListIndirectTasks } from "../usecase/listIndirectTasks";
import { createApp } from "./app";

const CLIENT_ADDRESS = "203.0.113.1";

const INVALID_REQUEST_MESSAGE = "入力内容に誤りがあります。入力を確認して、もう一度お試しください";
const CHOICES_MISMATCH_MESSAGE = "選んだ内容が現在の選択肢と合いません。事業概要から選び直して、もう一度お試しください";
const BUSINESS_NOT_FOUND_MESSAGE = "指定したビジネスが見つかりません。事業概要でビジネスを選び直してください";
const PAYLOAD_TOO_LARGE_MESSAGE = "送信する内容が大きすぎます。入力内容を見直して、もう一度お試しください";
const AI_UNAVAILABLE_MESSAGE =
  "AIによる処理に失敗しました。入力内容は残っています。時間をおいて、もう一度お試しください";
const AI_OUTPUT_INVALID_MESSAGE = "AIの回答を確認できませんでした。入力内容は残っています。もう一度お試しください";
const INTERNAL_ERROR_MESSAGE = "処理に失敗しました。時間をおいて、もう一度お試しください";
const CLIENT_LIMIT_MESSAGE = "この環境からの本日の利用回数が上限に達しました。明日以降にお試しください";
const GLOBAL_LIMIT_MESSAGE = "本日の診断の受付は上限に達しました。明日以降にお試しください";
const DAILY_LIMIT_STATUS_ERROR_MESSAGE = "診断に必要な情報を取得できませんでした。時間をおいて再度お試しください";
const EXCLUDED_CANDIDATES_LOG_MESSAGE = "AI が挙げた候補製品または活用案が条件を満たさないため、診断結果から除いた";
const MISSING_QUESTION_PAIRS_LOG_MESSAGE = "AI が質問を作れなかった固有プロセスと強みの組がある";

const QUESTION = "接客のプロセスで、どんな工夫をしていますか";
const ANSWER_EXAMPLE = "毎朝確認する";
const AI_RETURNS_QUESTION = `AI が、価値創出の固有プロセス『接客する』の質問『${QUESTION}』と回答例『${ANSWER_EXAMPLE}』を返すとき`;
const AI_RETURNS_QUESTIONS_FOR_THREE_STRENGTHS = `AI が、価値創出の固有プロセス『接客する』の、強み『対応が早い』『品質が高い』『価格が安い』それぞれの質問『${QUESTION}』と回答例『${ANSWER_EXAMPLE}』を返すとき`;
const GENERATE_QUESTIONS_WHEN =
  "質問生成 API に、ビジネス『小売店』、強み『対応が早い』、価値創出の固有プロセス『接客する』を指定して呼び出す";
const SHOP_AND_STRENGTH = "ビジネス『小売店』、形態『店舗』、強み『対応が早い』";
const EXPENSE_TASK_ANSWER = "専任 2 人、システムの割合 0%、困りごと『手作業が多い』のある間接業務『経費精算』の回答";
const FIRST_DIAGNOSIS_WHEN = `診断 API に、${SHOP_AND_STRENGTH}、価値創出の固有プロセス『接客する』の回答『毎朝確認する』、間接業務『経費精算』の回答（専任 2 人、システムの割合 0%、困りごと『手作業が多い』）、間接業務『採用』の回答（専任・兼任ともに空欄、システムの割合 0%、困りごと『手作業が多い』）を指定して呼び出す`;
const CLIENT_LIMIT_DIAGNOSIS_WHEN = [
  `同じ接続元から、診断 API に、${SHOP_AND_STRENGTH}を指定して、利用上限の回数だけ呼び出す`,
  `同じ接続元から、診断 API に、${SHOP_AND_STRENGTH}を指定して呼び出す`,
] as const;
const CLIENT_LIMIT_QUESTIONS_WHEN = [
  "同じ接続元から、質問生成 API に、ビジネス『小売店』、強み『対応が早い』、価値創出の固有プロセス『接客する』を指定して、利用上限の回数だけ呼び出す",
  "同じ接続元から、質問生成 API に、ビジネス『小売店』、強み『対応が早い』、価値創出の固有プロセス『接客する』を指定して呼び出す",
] as const;
const GLOBAL_LIMIT_DIAGNOSIS_WHEN = [
  `それぞれ異なる接続元から、診断 API に、${SHOP_AND_STRENGTH}を指定して、利用上限の回数だけ呼び出す`,
  `別の接続元『203.0.113.100』から、診断 API に、${SHOP_AND_STRENGTH}を指定して呼び出す`,
] as const;
const GLOBAL_LIMIT_PROCESS_LINKS_WHEN = [
  `それぞれ異なる接続元から、診断 API に、${SHOP_AND_STRENGTH}を指定して、利用上限の回数だけ呼び出す`,
  "別の接続元『203.0.113.100』から、プロセスのつながり API に、ビジネス『小売店』、価値創出の固有プロセス『接客する』の回答、省力化の固有プロセス『経理処理をする』の回答（システムの割合 20%）を指定して呼び出す",
] as const;
const PROCESS_LINKS_WHEN =
  "プロセスのつながり API に、ビジネス『小売店』、価値創出の固有プロセス『接客する』の回答、省力化の固有プロセス『経理処理をする』の回答（システムの割合 20%）を指定して呼び出す";

let harness: ReturnType<typeof createLimitedDiagnosisHarness>;
let app: ReturnType<typeof createApp>;
let errorLog: ReturnType<typeof vi.spyOn>;
let warnLog: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  harness = createLimitedDiagnosisHarness();
  app = createApp({
    getBusinessChoices: createGetBusinessChoices(harness.choicesReader),
    getDiagnosisInput: createGetDiagnosisInput(harness.diagnosisInputReader),
    listIndirectTasks: createListIndirectTasks(new FakeIndirectTaskReader([])),
    generateQuestions: harness.generateQuestions,
    readProcessLinks: harness.readProcessLinks,
    diagnose: harness.diagnose,
    getDailyLimitStatus: harness.getDailyLimitStatus,
  });
  errorLog = vi.spyOn(console, "error").mockImplementation(() => undefined);
  warnLog = vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  errorLog.mockRestore();
  warnLog.mockRestore();
});

/** 出力された Warn ログのうち、メッセージが一致するものを、JSON として読んだ形で返す。 */
function readWarnLogs(message: string): Record<string, unknown>[] {
  const logs: Record<string, unknown>[] = warnLog.mock.calls.map((call: unknown[]) => JSON.parse(String(call[0])));
  return logs.filter((log) => log.message === message);
}

function postJson(
  path: string,
  body: unknown,
  headers: Record<string, string> = { "cf-connecting-ip": CLIENT_ADDRESS },
) {
  return app.request(path, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const questionsRequest = {
  businessId: MASTER_IDS.business,
  strengths: ["対応が早い"],
  processIds: [MASTER_IDS.serviceProcess],
};

function buildDiagnoseRequestBody(overrides: Record<string, unknown> = {}) {
  return {
    businessId: MASTER_IDS.business,
    selectedFormIds: [MASTER_IDS.storeForm],
    strengths: ["対応が早い"],
    valueCreationProcesses: [],
    laborSavingProcesses: [],
    indirectTasks: [],
    ...overrides,
  };
}

function setQuestionDraft(): void {
  harness.questionGenerator.drafts = [
    { processId: MASTER_IDS.serviceProcess, strengthIndex: 0, question: QUESTION, answerExample: ANSWER_EXAMPLE },
  ];
}

function postQuestionsFrom(clientAddress: string) {
  return postJson("/api/questions", questionsRequest, { "cf-connecting-ip": clientAddress });
}

function postDiagnosisFrom(clientAddress: string) {
  return postJson("/api/diagnoses", buildDiagnoseRequestBody(), { "cf-connecting-ip": clientAddress });
}

async function postFirstDiagnosis() {
  harness.corenessScorer.uniformCoreness = 3;
  const response = await postJson(
    "/api/diagnoses",
    buildDiagnoseRequestBody({
      valueCreationProcesses: [createValueCreationAnswer(MASTER_IDS.serviceProcess)],
      indirectTasks: [
        toRequestBody(createIndirectTaskAnswer(MASTER_IDS.expenseTask, 2)),
        toRequestBody(createIndirectTaskAnswer(MASTER_IDS.recruitTask, undefined)),
      ],
    }),
  );
  return { response, body: (await response.json()) as DiagnoseResponse };
}

/** 回答を、空欄を null で表すリクエストの形にする。 */
function toRequestBody<T extends { workload: Workload }>(answer: T) {
  return {
    ...answer,
    workload: {
      dedicatedCount: answer.workload.dedicatedCount ?? null,
      concurrentCount: answer.workload.concurrentCount ?? null,
      concurrentTimeSharePercent: answer.workload.concurrentTimeSharePercent ?? null,
    },
  };
}

describe("[本体:事業内容入力:事業部門]質問の生成", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: AI_RETURNS_QUESTION,
          When: [GENERATE_QUESTIONS_WHEN],
          Then: `価値創出の固有プロセス『接客する』の質問『${QUESTION}』と回答例『${ANSWER_EXAMPLE}』が返る`,
        },
      ],
    },
    async () => {
      setQuestionDraft();

      const response = await postJson("/api/questions", questionsRequest);

      const body = (await response.json()) as {
        questions: { processId: string; question: string; answerExample: string }[];
      };
      expect(
        body.questions.map(({ processId, question, answerExample }) => ({ processId, question, answerExample })),
      ).toEqual([{ processId: MASTER_IDS.serviceProcess, question: QUESTION, answerExample: ANSWER_EXAMPLE }]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: AI_RETURNS_QUESTION,
          When: [GENERATE_QUESTIONS_WHEN],
          Then: "質問の強みは、入力した強み『対応が早い』になる",
        },
      ],
    },
    async () => {
      setQuestionDraft();

      const response = await postJson("/api/questions", questionsRequest);

      expect(await response.json()).toMatchObject({ questions: [{ strength: "対応が早い" }] });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["件数・有無"],
      steps: [
        {
          When: [
            "質問生成 API に、ビジネス『小売店』、価値創出の固有プロセス『接客する』、強み 0 件を指定して呼び出す",
          ],
          Then: "ステータス 400 のエラーが返る",
        },
      ],
    },
    async () => {
      const response = await postJson("/api/questions", { ...questionsRequest, strengths: [] });

      expect(response.status).toBe(400);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["件数・有無"],
      steps: [
        {
          When: [
            "質問生成 API に、ビジネス『小売店』、価値創出の固有プロセス『接客する』、強み 0 件を指定して呼び出す",
          ],
          Then: "項目『strengths』に案内『お客様が自社を選ぶ理由を具体的に入力してください』が付いたエラーが返る",
        },
      ],
    },
    async () => {
      const response = await postJson("/api/questions", { ...questionsRequest, strengths: [] });

      expect(await response.json()).toMatchObject({
        error: {
          code: "invalid_request",
          fields: [{ path: "strengths", message: "お客様が自社を選ぶ理由を具体的に入力してください" }],
        },
      });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["境界値"],
      steps: [
        {
          When: [
            "質問生成 API に、ビジネス『小売店』、価値創出の固有プロセス『接客する』、強み『対応が早い』『品質が高い』『価格が安い』『立地が良い』の 4 件を指定して呼び出す",
          ],
          Then: "項目『strengths』に案内『お客様が自社を選ぶ理由は3つまでです』が付いたエラーが返る",
        },
      ],
    },
    async () => {
      const response = await postJson("/api/questions", {
        ...questionsRequest,
        strengths: ["対応が早い", "品質が高い", "価格が安い", "立地が良い"],
      });

      expect(await response.json()).toMatchObject({
        error: {
          code: "invalid_request",
          fields: [{ path: "strengths", message: "お客様が自社を選ぶ理由は3つまでです" }],
        },
      });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          Given: AI_RETURNS_QUESTIONS_FOR_THREE_STRENGTHS,
          When: [
            "質問生成 API に、ビジネス『小売店』、価値創出の固有プロセス『接客する』、強み『対応が早い』『品質が高い』『価格が安い』の 3 件を指定して呼び出す",
          ],
          Then: "質問の強みは、入力した強み『対応が早い』『品質が高い』『価格が安い』の順になる",
        },
      ],
    },
    async () => {
      harness.questionGenerator.drafts = [0, 1, 2].map((strengthIndex) => ({
        processId: MASTER_IDS.serviceProcess,
        strengthIndex,
        question: QUESTION,
        answerExample: ANSWER_EXAMPLE,
      }));

      const response = await postJson("/api/questions", {
        ...questionsRequest,
        strengths: ["対応が早い", "品質が高い", "価格が安い"],
      });

      const body = (await response.json()) as { questions: { strength: string }[] };
      expect(body.questions.map(({ strength }) => strength)).toEqual(["対応が早い", "品質が高い", "価格が安い"]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          Given: AI_RETURNS_QUESTION,
          When: [
            "質問生成 API に、ビジネス『小売店』、価値創出の固有プロセス『接客する』、100 文字の強みを 1 件指定して呼び出す",
          ],
          Then: `質問『${QUESTION}』が返る`,
        },
      ],
    },
    async () => {
      setQuestionDraft();

      const response = await postJson("/api/questions", { ...questionsRequest, strengths: ["あ".repeat(100)] });

      expect(await response.json()).toMatchObject({ questions: [{ question: QUESTION }] });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["境界値"],
      steps: [
        {
          When: [
            "質問生成 API に、ビジネス『小売店』、価値創出の固有プロセス『接客する』、101 文字の強みを 1 件指定して呼び出す",
          ],
          Then: "項目『strengths.0』に案内『100文字以内で入力してください』が付いたエラーが返る",
        },
      ],
    },
    async () => {
      const response = await postJson("/api/questions", { ...questionsRequest, strengths: ["あ".repeat(101)] });

      expect(await response.json()).toMatchObject({
        error: { fields: [{ path: "strengths.0", message: "100文字以内で入力してください" }] },
      });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["エッジケース"],
      steps: [
        {
          When: ["質問生成 API に、JSON ではない本文『{壊れた』を指定して呼び出す"],
          Then: `エラー『${INVALID_REQUEST_MESSAGE}』が返る`,
        },
      ],
    },
    async () => {
      const response = await postJson("/api/questions", "{壊れた");

      expect(await response.json()).toMatchObject({
        error: { code: "invalid_request", message: INVALID_REQUEST_MESSAGE },
      });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          Given: AI_RETURNS_QUESTION,
          When: [
            "質問生成 API に、ビジネス『小売店』、強み『対応が早い』、価値創出の固有プロセス『接客する』を指定し、末尾に空白を足して 131072 バイトにした本文で呼び出す",
          ],
          Then: `質問『${QUESTION}』が返る`,
        },
      ],
    },
    async () => {
      setQuestionDraft();
      const requestBody = JSON.stringify(questionsRequest);
      const paddingBytes = 131072 - new TextEncoder().encode(requestBody).length;

      const response = await postJson("/api/questions", requestBody + " ".repeat(paddingBytes));

      expect(await response.json()).toMatchObject({ questions: [{ question: QUESTION }] });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["境界値"],
      steps: [
        {
          When: ["質問生成 API に、131072 バイトより 1 バイト大きい本文を指定して呼び出す"],
          Then: "ステータス 413 のエラーが返る",
        },
      ],
    },
    async () => {
      const response = await postJson("/api/questions", "x".repeat(131073));

      expect(response.status).toBe(413);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["境界値"],
      steps: [
        {
          When: ["質問生成 API に、131072 バイトより 1 バイト大きい本文を指定して呼び出す"],
          Then: `エラー『${PAYLOAD_TOO_LARGE_MESSAGE}』が返る`,
        },
      ],
    },
    async () => {
      const response = await postJson("/api/questions", "x".repeat(131073));

      expect(await response.json()).toMatchObject({
        error: { code: "payload_too_large", message: PAYLOAD_TOO_LARGE_MESSAGE },
      });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: "ビジネス『小売店』だけが登録されているとき",
          When: [
            "質問生成 API に、ビジネス『金属プレス』、強み『対応が早い』、価値創出の固有プロセス『接客する』を指定して呼び出す",
          ],
          Then: "ステータス 404 のエラーが返る",
        },
      ],
    },
    async () => {
      const response = await postJson("/api/questions", {
        ...questionsRequest,
        businessId: MASTER_IDS.unknownBusiness,
      });

      expect(response.status).toBe(404);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: "ビジネス『小売店』だけが登録されているとき",
          When: [
            "質問生成 API に、ビジネス『金属プレス』、強み『対応が早い』、価値創出の固有プロセス『接客する』を指定して呼び出す",
          ],
          Then: `エラー『${BUSINESS_NOT_FOUND_MESSAGE}』が返る`,
        },
      ],
    },
    async () => {
      const response = await postJson("/api/questions", {
        ...questionsRequest,
        businessId: MASTER_IDS.unknownBusiness,
      });

      expect(await response.json()).toMatchObject({
        error: { code: "business_not_found", message: BUSINESS_NOT_FOUND_MESSAGE },
      });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["同値分割"],
      steps: [
        {
          Given: "固有プロセス『経理処理をする』が、省力化の固有プロセスとして登録されているとき",
          When: [
            "質問生成 API に、ビジネス『小売店』、強み『対応が早い』、固有プロセス『経理処理をする』を指定して呼び出す",
          ],
          Then: `エラー『${CHOICES_MISMATCH_MESSAGE}』が返る`,
        },
      ],
    },
    async () => {
      const response = await postJson("/api/questions", {
        ...questionsRequest,
        processIds: [MASTER_IDS.accountingProcess],
      });

      expect(await response.json()).toMatchObject({
        error: { code: "invalid_request", message: CHOICES_MISMATCH_MESSAGE },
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
          Given: "AI を呼び出せないとき",
          When: [GENERATE_QUESTIONS_WHEN],
          Then: "ステータス 503 のエラーが返る",
        },
      ],
    },
    async () => {
      harness.questionGenerator.failure = new AiUnavailableError("接続できない");

      const response = await postJson("/api/questions", questionsRequest);

      expect(response.status).toBe(503);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗", "回復確認"],
      steps: [
        {
          Given: "AI を呼び出せないとき",
          When: [GENERATE_QUESTIONS_WHEN],
          Then: `エラー『${AI_UNAVAILABLE_MESSAGE}』が返る`,
        },
        {
          Given: AI_RETURNS_QUESTION,
          When: [GENERATE_QUESTIONS_WHEN],
          Then: `質問『${QUESTION}』が返る`,
        },
      ],
    },
    async () => {
      harness.questionGenerator.failure = new AiUnavailableError("接続できない");
      const failedResponse = await postJson("/api/questions", questionsRequest);
      expect(await failedResponse.json()).toMatchObject({
        error: { code: "ai_unavailable", message: AI_UNAVAILABLE_MESSAGE },
      });

      harness.questionGenerator.failure = undefined;
      setQuestionDraft();
      const recoveredResponse = await postJson("/api/questions", questionsRequest);
      expect(await recoveredResponse.json()).toMatchObject({ questions: [{ question: QUESTION }] });
    },
  );
});

const TWO_STRENGTHS_QUESTIONS_WHEN =
  "質問生成 API に、ビジネス『小売店』、強み『対応が早い』『品質が高い』、価値創出の固有プロセス『接客する』を指定して呼び出す";
const AI_RETURNS_ONLY_FIRST_STRENGTH_QUESTION = `AI が、価値創出の固有プロセス『接客する』の、強み『対応が早い』の質問『${QUESTION}』と回答例『${ANSWER_EXAMPLE}』だけを返し、強み『品質が高い』の質問を返さないとき`;
const AI_RETURNS_BOTH_STRENGTH_QUESTIONS = `AI が、価値創出の固有プロセス『接客する』の、強み『対応が早い』『品質が高い』それぞれの質問『${QUESTION}』と回答例『${ANSWER_EXAMPLE}』を返すとき`;
const AI_RETURNS_QUESTION_FOR_FIRST_STRENGTH = `AI が、価値創出の固有プロセス『接客する』の、強み『対応が早い』の質問『${QUESTION}』と回答例『${ANSWER_EXAMPLE}』を返すとき`;
const AI_RETURNS_NO_QUESTION = "AI が、質問を 1 問も返さないとき";
const twoStrengthsQuestionsRequest = { ...questionsRequest, strengths: ["対応が早い", "品質が高い"] };

function setQuestionDraftForStrengths(strengthIndexes: readonly number[]): void {
  harness.questionGenerator.drafts = strengthIndexes.map((strengthIndex) => ({
    processId: MASTER_IDS.serviceProcess,
    strengthIndex,
    question: QUESTION,
    answerExample: ANSWER_EXAMPLE,
  }));
}

type QuestionsResponseBody = {
  questions: { processId: string; strength: string; question: string }[];
};

describe("[本体:事業内容入力:事業部門]質問を作れなかったときの応答", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗", "件数・有無"],
      steps: [
        {
          Given: AI_RETURNS_ONLY_FIRST_STRENGTH_QUESTION,
          When: [TWO_STRENGTHS_QUESTIONS_WHEN],
          Then: "応答のステータスは 200 になる",
        },
      ],
    },
    async () => {
      setQuestionDraftForStrengths([0]);

      const response = await postJson("/api/questions", twoStrengthsQuestionsRequest);

      expect(response.status).toBe(200);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗", "件数・有無"],
      steps: [
        {
          Given: AI_RETURNS_ONLY_FIRST_STRENGTH_QUESTION,
          When: [TWO_STRENGTHS_QUESTIONS_WHEN],
          Then: `強み『対応が早い』の質問『${QUESTION}』の 1 問だけが返る`,
        },
      ],
    },
    async () => {
      setQuestionDraftForStrengths([0]);

      const response = await postJson("/api/questions", twoStrengthsQuestionsRequest);

      const body = (await response.json()) as QuestionsResponseBody;
      expect(body.questions.map(({ strength, question }) => ({ strength, question }))).toEqual([
        { strength: "対応が早い", question: QUESTION },
      ]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗", "件数・有無"],
      steps: [
        {
          Given: AI_RETURNS_NO_QUESTION,
          When: [GENERATE_QUESTIONS_WHEN],
          Then: "ステータス 502 のエラーが返る",
        },
      ],
    },
    async () => {
      harness.questionGenerator.drafts = [];

      const response = await postJson("/api/questions", questionsRequest);

      expect(response.status).toBe(502);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗", "件数・有無"],
      steps: [
        {
          Given: AI_RETURNS_NO_QUESTION,
          When: [GENERATE_QUESTIONS_WHEN],
          Then: `エラー『${AI_OUTPUT_INVALID_MESSAGE}』が返る`,
        },
      ],
    },
    async () => {
      harness.questionGenerator.drafts = [];

      const response = await postJson("/api/questions", questionsRequest);

      expect(await response.json()).toMatchObject({
        error: { code: "ai_output_invalid", message: AI_OUTPUT_INVALID_MESSAGE },
      });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗", "件数・有無", "回復確認"],
      steps: [
        {
          Given: AI_RETURNS_ONLY_FIRST_STRENGTH_QUESTION,
          When: [TWO_STRENGTHS_QUESTIONS_WHEN],
          Then: `強み『対応が早い』の質問『${QUESTION}』の 1 問だけが返る`,
        },
        {
          Given: AI_RETURNS_BOTH_STRENGTH_QUESTIONS,
          When: [TWO_STRENGTHS_QUESTIONS_WHEN],
          Then: "すべての強みの質問が返る",
        },
      ],
    },
    async () => {
      setQuestionDraftForStrengths([0]);
      const partialResponse = await postJson("/api/questions", twoStrengthsQuestionsRequest);
      const partialBody = (await partialResponse.json()) as QuestionsResponseBody;
      expect(partialBody.questions.map(({ strength, question }) => ({ strength, question }))).toEqual([
        { strength: "対応が早い", question: QUESTION },
      ]);

      setQuestionDraftForStrengths([0, 1]);
      const recoveredResponse = await postJson("/api/questions", twoStrengthsQuestionsRequest);

      const recoveredBody = (await recoveredResponse.json()) as QuestionsResponseBody;
      expect(recoveredBody.questions.map(({ processId, strength }) => ({ processId, strength }))).toEqual([
        { processId: MASTER_IDS.serviceProcess, strength: "対応が早い" },
        { processId: MASTER_IDS.serviceProcess, strength: "品質が高い" },
      ]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗", "件数・有無", "回復確認"],
      steps: [
        {
          Given: AI_RETURNS_NO_QUESTION,
          When: [GENERATE_QUESTIONS_WHEN],
          Then: "ステータス 502 のエラーが返る",
        },
        {
          Given: AI_RETURNS_QUESTION_FOR_FIRST_STRENGTH,
          When: [GENERATE_QUESTIONS_WHEN],
          Then: "すべての強みの質問が返る",
        },
      ],
    },
    async () => {
      harness.questionGenerator.drafts = [];
      const failedResponse = await postJson("/api/questions", questionsRequest);
      expect(failedResponse.status).toBe(502);

      setQuestionDraftForStrengths([0]);
      const recoveredResponse = await postJson("/api/questions", questionsRequest);

      const recoveredBody = (await recoveredResponse.json()) as QuestionsResponseBody;
      expect(recoveredBody.questions.map(({ processId, strength }) => ({ processId, strength }))).toEqual([
        { processId: MASTER_IDS.serviceProcess, strength: "対応が早い" },
      ]);
    },
  );
});

describe("[本体:事業内容入力:事業部門]質問を作れなかった組の警告ログ", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: AI_RETURNS_ONLY_FIRST_STRENGTH_QUESTION,
          When: [TWO_STRENGTHS_QUESTIONS_WHEN],
          Then: "警告ログの内容は、メッセージ『AI が質問を作れなかった固有プロセスと強みの組がある』、ビジネス『小売店』の ID、質問を作れなかった組 (固有プロセス『接客する』の ID と強みの番号 1) だけになる",
        },
      ],
    },
    async () => {
      setQuestionDraftForStrengths([0]);

      await postJson("/api/questions", twoStrengthsQuestionsRequest);

      expect(readWarnLogs(MISSING_QUESTION_PAIRS_LOG_MESSAGE)).toEqual([
        {
          message: MISSING_QUESTION_PAIRS_LOG_MESSAGE,
          businessId: MASTER_IDS.business,
          missingPairs: [{ processId: MASTER_IDS.serviceProcess, strengthIndex: 1 }],
        },
      ]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: AI_RETURNS_BOTH_STRENGTH_QUESTIONS,
          When: [TWO_STRENGTHS_QUESTIONS_WHEN],
          Then: "警告ログ『AI が質問を作れなかった固有プロセスと強みの組がある』は出力されない",
        },
      ],
    },
    async () => {
      setQuestionDraftForStrengths([0, 1]);

      await postJson("/api/questions", twoStrengthsQuestionsRequest);

      expect(readWarnLogs(MISSING_QUESTION_PAIRS_LOG_MESSAGE)).toEqual([]);
    },
  );
});

describe("[本体:IT導入提案:診断の実行]プロセスのつながりの読み取り", () => {
  const linksRequest = {
    businessId: MASTER_IDS.business,
    valueCreationProcesses: [createValueCreationAnswer(MASTER_IDS.serviceProcess)],
    laborSavingProcesses: [
      { processId: MASTER_IDS.accountingProcess, systemization: createSystemizationWithSystemPercent(20) },
    ],
  };
  const link = { fromProcessId: MASTER_IDS.serviceProcess, toProcessId: MASTER_IDS.accountingProcess };

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "AI が、起点が固有プロセス『接客する』、終点が固有プロセス『経理処理をする』のつながりを 1 組返すとき",
          When: [PROCESS_LINKS_WHEN],
          Then: "起点が『接客する』、終点が『経理処理をする』のつながりが返る",
        },
      ],
    },
    async () => {
      harness.processLinkReader.links = [link];

      const response = await postJson("/api/process-links", linksRequest);

      expect(await response.json()).toEqual({ links: [link] });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: "AI を呼び出せないとき",
          When: [PROCESS_LINKS_WHEN],
          Then: "ステータス 503 のエラーが返る",
        },
      ],
    },
    async () => {
      harness.processLinkReader.failure = new AiUnavailableError("接続できない");

      const response = await postJson("/api/process-links", linksRequest);

      expect(response.status).toBe(503);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: "AI を呼び出せないとき",
          When: [PROCESS_LINKS_WHEN],
          Then: `エラー『${AI_UNAVAILABLE_MESSAGE}』が返る`,
        },
      ],
    },
    async () => {
      harness.processLinkReader.failure = new AiUnavailableError("接続できない");

      const response = await postJson("/api/process-links", linksRequest);

      expect(await response.json()).toMatchObject({
        error: { code: "ai_unavailable", message: AI_UNAVAILABLE_MESSAGE },
      });
    },
  );
});

describe("[本体:IT導入提案:診断の実行]診断結果の算出", () => {
  const CORENESS_3 = "AI が、回答した固有プロセスのコア度をすべて 3 点と採点するとき";

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: CORENESS_3,
          When: [FIRST_DIAGNOSIS_WHEN],
          Then: "価値創出の固有プロセス『接客する』のコア度は 3 点になる",
        },
      ],
    },
    async () => {
      const { body } = await postFirstDiagnosis();

      expect(body.valueCreationResults).toMatchObject([{ processId: MASTER_IDS.serviceProcess, coreness: 3 }]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: CORENESS_3,
          When: [FIRST_DIAGNOSIS_WHEN],
          Then: "価値創出の固有プロセス『接客する』は提案の対象になる",
        },
      ],
    },
    async () => {
      const { body } = await postFirstDiagnosis();

      expect(body.valueCreationResults).toMatchObject([
        { processId: MASTER_IDS.serviceProcess, isProposalTarget: true },
      ]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: CORENESS_3,
          When: [FIRST_DIAGNOSIS_WHEN],
          Then: "省力化の固有プロセスの結果は 0 件になる",
        },
      ],
    },
    async () => {
      const { body } = await postFirstDiagnosis();

      expect(body.laborSavingResults).toEqual([]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [FIRST_DIAGNOSIS_WHEN],
          Then: "間接業務『経費精算』の専任換算人数は 2 人になる",
        },
      ],
    },
    async () => {
      const { body } = await postFirstDiagnosis();

      expect(body.indirectTaskResults).toMatchObject([
        { indirectTaskId: MASTER_IDS.expenseTask, fullTimeEquivalent: 2 },
        { indirectTaskId: MASTER_IDS.recruitTask },
      ]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [FIRST_DIAGNOSIS_WHEN],
          Then: "間接業務『経費精算』のシステム未導入分の専任換算人数は 2 人になる",
        },
      ],
    },
    async () => {
      const { body } = await postFirstDiagnosis();

      expect(body.indirectTaskResults[0]).toMatchObject({
        indirectTaskId: MASTER_IDS.expenseTask,
        notIntroducedFullTimeEquivalent: 2,
      });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [FIRST_DIAGNOSIS_WHEN],
          Then: "間接業務『経費精算』は提案の対象になる",
        },
      ],
    },
    async () => {
      const { body } = await postFirstDiagnosis();

      expect(body.indirectTaskResults[0]).toMatchObject({
        indirectTaskId: MASTER_IDS.expenseTask,
        isProposalTarget: true,
      });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          When: [FIRST_DIAGNOSIS_WHEN],
          Then: "間接業務『採用』の専任換算人数は null になる",
        },
      ],
    },
    async () => {
      const { body } = await postFirstDiagnosis();

      expect(body.indirectTaskResults[1]).toMatchObject({
        indirectTaskId: MASTER_IDS.recruitTask,
        fullTimeEquivalent: null,
      });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          When: [FIRST_DIAGNOSIS_WHEN],
          Then: "間接業務『採用』のシステム未導入分の専任換算人数は null になる",
        },
      ],
    },
    async () => {
      const { body } = await postFirstDiagnosis();

      expect(body.indirectTaskResults[1]).toMatchObject({
        indirectTaskId: MASTER_IDS.recruitTask,
        notIntroducedFullTimeEquivalent: null,
      });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          When: [FIRST_DIAGNOSIS_WHEN],
          Then: "間接業務『採用』は提案の対象にならない",
        },
      ],
    },
    async () => {
      const { body } = await postFirstDiagnosis();

      expect(body.indirectTaskResults[1]).toMatchObject({
        indirectTaskId: MASTER_IDS.recruitTask,
        isProposalTarget: false,
      });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: CORENESS_3,
          When: [FIRST_DIAGNOSIS_WHEN],
          Then: "提案は、価値創出の固有プロセス『接客する』の攻めの投資、間接業務『経費精算』の守りの投資の順に返る",
        },
      ],
    },
    async () => {
      const { body } = await postFirstDiagnosis();

      expect(body.proposals).toMatchObject([
        { kind: "offenseInvestment", target: { type: "process", processId: MASTER_IDS.serviceProcess } },
        { kind: "defenseInvestment", target: { type: "indirect_task", indirectTaskId: MASTER_IDS.expenseTask } },
      ]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: CORENESS_3,
          When: [FIRST_DIAGNOSIS_WHEN],
          Then: "攻めの投資の提案の困りごとの要約は null になる",
        },
      ],
    },
    async () => {
      const { body } = await postFirstDiagnosis();

      expect(body.proposals[0]?.problemSummary).toBeNull();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "AI が、間接業務『経費精算』の困りごとを『紙の申請が滞る』と要約するとき",
          When: [FIRST_DIAGNOSIS_WHEN],
          Then: "守りの投資の提案の困りごとの要約は『紙の申請が滞る』になる",
        },
      ],
    },
    async () => {
      const { body } = await postFirstDiagnosis();

      expect(body.proposals[1]?.problemSummary).toBe("紙の申請が滞る");
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: CORENESS_3,
          When: [FIRST_DIAGNOSIS_WHEN],
          Then: "提案が1件もないときの理由は 0 件になる",
        },
      ],
    },
    async () => {
      const { body } = await postFirstDiagnosis();

      expect(body.noProposalReasons).toEqual([]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: CORENESS_3,
          When: [FIRST_DIAGNOSIS_WHEN],
          Then: "活用案は 0 件になる",
        },
      ],
    },
    async () => {
      const { body } = await postFirstDiagnosis();

      expect(body.utilizationIdeas).toEqual([]);
    },
  );

  const NO_PROPOSAL_WHEN = `診断 API に、${SHOP_AND_STRENGTH}、価値創出の固有プロセス『接客する』の回答『毎朝確認する』、間接業務『採用』の回答（専任・兼任ともに空欄、システムの割合 0%、困りごと『手作業が多い』）を指定して呼び出す`;
  const CORENESS_1 = "AI が、回答した固有プロセスのコア度をすべて 1 点と採点するとき";

  async function postNoProposalDiagnosis() {
    harness.corenessScorer.uniformCoreness = 1;
    const response = await postJson(
      "/api/diagnoses",
      buildDiagnoseRequestBody({
        valueCreationProcesses: [createValueCreationAnswer(MASTER_IDS.serviceProcess)],
        indirectTasks: [toRequestBody(createIndirectTaskAnswer(MASTER_IDS.recruitTask, undefined))],
      }),
    );
    return { response, body: (await response.json()) as DiagnoseResponse };
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: CORENESS_1,
          When: [NO_PROPOSAL_WHEN],
          Then: "提案は 0 件になる",
        },
      ],
    },
    async () => {
      const { body } = await postNoProposalDiagnosis();

      expect(body.proposals).toEqual([]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: CORENESS_1,
          When: [NO_PROPOSAL_WHEN],
          Then: "提案が1件もないときの理由は、『no_related_process』『labor_saving_unmeasurable』の順に 2 件になる",
        },
      ],
    },
    async () => {
      const { body } = await postNoProposalDiagnosis();

      expect(body.noProposalReasons).toEqual(["no_related_process", "labor_saving_unmeasurable"]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["同値分割"],
      steps: [
        {
          When: [
            `診断 API に、${SHOP_AND_STRENGTH}、価値創出の固有プロセス『接客する』の回答（紙・口頭 90%、Excel・スプレッドシート 0%、システム 0%）を指定して呼び出す`,
          ],
          Then: "ステータス 400 のエラーが返る",
        },
      ],
    },
    async () => {
      const answer = createValueCreationAnswer(MASTER_IDS.serviceProcess);
      const response = await postJson(
        "/api/diagnoses",
        buildDiagnoseRequestBody({
          valueCreationProcesses: [
            { ...answer, systemization: { ...answer.systemization, paperAndVerbalPercent: 90 } },
          ],
        }),
      );

      expect(response.status).toBe(400);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["同値分割"],
      steps: [
        {
          When: [
            `診断 API に、${SHOP_AND_STRENGTH}、価値創出の固有プロセス『接客する』の回答（紙・口頭 90%、Excel・スプレッドシート 0%、システム 0%）を指定して呼び出す`,
          ],
          Then: "項目『valueCreationProcesses.0.systemization』に案内『3つの割合の合計を100%にしてください』が付いたエラーが返る",
        },
      ],
    },
    async () => {
      const answer = createValueCreationAnswer(MASTER_IDS.serviceProcess);
      const response = await postJson(
        "/api/diagnoses",
        buildDiagnoseRequestBody({
          valueCreationProcesses: [
            { ...answer, systemization: { ...answer.systemization, paperAndVerbalPercent: 90 } },
          ],
        }),
      );

      expect(await response.json()).toMatchObject({
        error: {
          fields: [{ path: "valueCreationProcesses.0.systemization", message: "3つの割合の合計を100%にしてください" }],
        },
      });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      steps: [
        {
          When: [
            `診断 API に、${SHOP_AND_STRENGTH}、価値創出の固有プロセス『接客する』の回答（紙・口頭 45%、Excel・スプレッドシート 0%、システム 55%）を指定して呼び出す`,
          ],
          Then: "項目『valueCreationProcesses.0.systemization.systemPercent』に案内『10%刻みで入力してください』が付いたエラーが返る",
        },
      ],
    },
    async () => {
      const answer = createValueCreationAnswer(MASTER_IDS.serviceProcess);
      const response = await postJson(
        "/api/diagnoses",
        buildDiagnoseRequestBody({
          valueCreationProcesses: [
            { ...answer, systemization: { ...answer.systemization, paperAndVerbalPercent: 45, systemPercent: 55 } },
          ],
        }),
      );

      expect(await response.json()).toMatchObject({
        error: {
          fields: expect.arrayContaining([
            { path: "valueCreationProcesses.0.systemization.systemPercent", message: "10%刻みで入力してください" },
          ]),
        },
      });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["エッジケース"],
      steps: [
        {
          When: [
            `診断 API に、${SHOP_AND_STRENGTH}、価値創出の固有プロセス『接客する』の回答（システムの割合 0%、データ分析ありを選択）を指定して呼び出す`,
          ],
          Then: "項目『valueCreationProcesses.0.systemization』に案内『システムの割合が0%のときは、システムの活用を選べません』が付いたエラーが返る",
        },
      ],
    },
    async () => {
      const answer = createValueCreationAnswer(MASTER_IDS.serviceProcess);
      const response = await postJson(
        "/api/diagnoses",
        buildDiagnoseRequestBody({
          valueCreationProcesses: [{ ...answer, systemization: { ...answer.systemization, usesDataAnalysis: true } }],
        }),
      );

      expect(await response.json()).toMatchObject({
        error: {
          fields: [
            {
              path: "valueCreationProcesses.0.systemization",
              message: "システムの割合が0%のときは、システムの活用を選べません",
            },
          ],
        },
      });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["境界値"],
      steps: [
        {
          When: [
            `診断 API に、${SHOP_AND_STRENGTH}、省力化の固有プロセス『経理処理をする』の回答（専任 1 人、兼任 2 人、時間配分 101%）を指定して呼び出す`,
          ],
          Then: "項目『laborSavingProcesses.0.workload.concurrentTimeSharePercent』を誤りとするエラーが返る",
        },
      ],
    },
    async () => {
      const answer = toRequestBody(createLaborSavingAnswer(MASTER_IDS.accountingProcess, 1));
      const response = await postJson(
        "/api/diagnoses",
        buildDiagnoseRequestBody({
          laborSavingProcesses: [
            { ...answer, workload: { dedicatedCount: 1, concurrentCount: 2, concurrentTimeSharePercent: 101 } },
          ],
        }),
      );

      expect(await response.json()).toMatchObject({
        error: {
          code: "invalid_request",
          fields: [{ path: "laborSavingProcesses.0.workload.concurrentTimeSharePercent" }],
        },
      });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["境界値"],
      steps: [
        {
          When: [
            `診断 API に、${SHOP_AND_STRENGTH}、省力化の固有プロセス『経理処理をする』の回答（専任 -1 人）を指定して呼び出す`,
          ],
          Then: "項目『laborSavingProcesses.0.workload.dedicatedCount』を誤りとするエラーが返る",
        },
      ],
    },
    async () => {
      const answer = toRequestBody(createLaborSavingAnswer(MASTER_IDS.accountingProcess, 1));
      const response = await postJson(
        "/api/diagnoses",
        buildDiagnoseRequestBody({
          laborSavingProcesses: [
            { ...answer, workload: { dedicatedCount: -1, concurrentCount: null, concurrentTimeSharePercent: null } },
          ],
        }),
      );

      expect(await response.json()).toMatchObject({
        error: {
          code: "invalid_request",
          fields: [{ path: "laborSavingProcesses.0.workload.dedicatedCount" }],
        },
      });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["同値分割"],
      steps: [
        {
          When: [
            "診断 API に、ビジネス『小売店』、形態『店舗』、強み『品質が高い』、強み『対応が早い』への回答を持つ価値創出の固有プロセス『接客する』の回答を指定して呼び出す",
          ],
          Then: `エラー『${CHOICES_MISMATCH_MESSAGE}』が返る`,
        },
      ],
    },
    async () => {
      const response = await postJson(
        "/api/diagnoses",
        buildDiagnoseRequestBody({
          strengths: ["品質が高い"],
          valueCreationProcesses: [createValueCreationAnswer(MASTER_IDS.serviceProcess)],
        }),
      );

      expect(await response.json()).toMatchObject({
        error: { code: "invalid_request", message: CHOICES_MISMATCH_MESSAGE },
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
          Given: "AI が、提案の対象の間接業務『経費精算』の提案を返さないとき",
          When: [`診断 API に、${SHOP_AND_STRENGTH}、${EXPENSE_TASK_ANSWER}を指定して呼び出す`],
          Then: "ステータス 502 のエラーが返る",
        },
      ],
    },
    async () => {
      harness.investmentProposer.draft = { targetProposals: [], utilizationIdeas: [] };

      const response = await postJson(
        "/api/diagnoses",
        buildDiagnoseRequestBody({
          indirectTasks: [toRequestBody(createIndirectTaskAnswer(MASTER_IDS.expenseTask, 2))],
        }),
      );

      expect(response.status).toBe(502);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗", "回復確認"],
      steps: [
        {
          Given: "AI が、提案の対象の間接業務『経費精算』の提案を返さないとき",
          When: [`診断 API に、${SHOP_AND_STRENGTH}、${EXPENSE_TASK_ANSWER}を指定して呼び出す`],
          Then: `エラー『${AI_OUTPUT_INVALID_MESSAGE}』が返る`,
        },
        {
          Given: "AI が、提案の対象の間接業務『経費精算』の提案を返すとき",
          When: [`診断 API に、${SHOP_AND_STRENGTH}、${EXPENSE_TASK_ANSWER}を指定して呼び出す`],
          Then: "間接業務『経費精算』の専任換算人数は 2 人になる",
        },
      ],
    },
    async () => {
      const request = buildDiagnoseRequestBody({
        indirectTasks: [toRequestBody(createIndirectTaskAnswer(MASTER_IDS.expenseTask, 2))],
      });
      harness.investmentProposer.draft = { targetProposals: [], utilizationIdeas: [] };
      const failedResponse = await postJson("/api/diagnoses", request);
      expect(await failedResponse.json()).toMatchObject({
        error: { code: "ai_output_invalid", message: AI_OUTPUT_INVALID_MESSAGE },
      });

      harness.investmentProposer.draft = undefined;
      const recoveredResponse = await postJson("/api/diagnoses", request);
      expect(await recoveredResponse.json()).toMatchObject({
        indirectTaskResults: [{ indirectTaskId: MASTER_IDS.expenseTask, fullTimeEquivalent: 2 }],
      });
    },
  );
});

const AI_PICKS_PRODUCT_IN_NO_PROPOSAL_FOR_PACKING =
  "AI が、どの提案の候補製品にも無い製品『接客支援くん』を、固有プロセス『梱包する』にも使う活用案として挙げるとき";
const AI_PICKS_NO_CANDIDATE_OR_IDEA = "AI が、候補製品も活用案も挙げないとき";
const EXCLUDED_CANDIDATES_RESULT = "診断の応答の『確認できなかった候補製品や活用案の有無』";

function stubIdeaOfProductInNoProposal() {
  harness.investmentProposer.draft = {
    targetProposals: [createProposalText(MASTER_IDS.serviceProcess), createProposalText(MASTER_IDS.expenseTask)],
    utilizationIdeas: [
      {
        productId: BUSINESS_PRODUCT_ID,
        processId: MASTER_IDS.packingProcess,
        idea: "接客履歴を活かして使う",
        confirmations: [],
      },
    ],
  };
}

describe("[本体:IT導入提案:診断の実行]確認できなかった候補製品や活用案を伝える応答", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: AI_PICKS_PRODUCT_IN_NO_PROPOSAL_FOR_PACKING,
          When: [FIRST_DIAGNOSIS_WHEN],
          Then: `${EXCLUDED_CANDIDATES_RESULT}は、『あり』になる`,
        },
      ],
    },
    async () => {
      stubIdeaOfProductInNoProposal();

      const { body } = await postFirstDiagnosis();

      expect(body.hasExcludedCandidatesOrIdeas).toBe(true);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: AI_PICKS_NO_CANDIDATE_OR_IDEA,
          When: [FIRST_DIAGNOSIS_WHEN],
          Then: `${EXCLUDED_CANDIDATES_RESULT}は、『なし』になる`,
        },
      ],
    },
    async () => {
      const { body } = await postFirstDiagnosis();

      expect(body.hasExcludedCandidatesOrIdeas).toBe(false);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗", "回復確認"],
      steps: [
        {
          Given: AI_PICKS_PRODUCT_IN_NO_PROPOSAL_FOR_PACKING,
          When: [FIRST_DIAGNOSIS_WHEN],
          Then: `${EXCLUDED_CANDIDATES_RESULT}は、『あり』になる`,
        },
        {
          Given: AI_PICKS_NO_CANDIDATE_OR_IDEA,
          When: [FIRST_DIAGNOSIS_WHEN],
          Then: `${EXCLUDED_CANDIDATES_RESULT}は、『なし』になる`,
        },
      ],
    },
    async () => {
      stubIdeaOfProductInNoProposal();
      const excluded = await postFirstDiagnosis();
      expect(excluded.body.hasExcludedCandidatesOrIdeas).toBe(true);

      harness.investmentProposer.draft = undefined;
      const recovered = await postFirstDiagnosis();

      expect(recovered.body.hasExcludedCandidatesOrIdeas).toBe(false);
    },
  );
});

describe("[本体:IT導入提案:診断の実行]確認できなかった候補製品や活用案の警告ログ", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: AI_PICKS_PRODUCT_IN_NO_PROPOSAL_FOR_PACKING,
          When: [FIRST_DIAGNOSIS_WHEN],
          Then: "警告ログの内容は、メッセージ『AI が挙げた候補製品または活用案が条件を満たさないため、診断結果から除いた』、理由『提案の候補製品に載っていない製品の活用案』、確認できなかった活用案の製品『接客支援くん』と固有プロセス『梱包する』の ID、ビジネス『小売店』の ID だけになる",
        },
      ],
    },
    async () => {
      stubIdeaOfProductInNoProposal();

      await postFirstDiagnosis();

      expect(readWarnLogs(EXCLUDED_CANDIDATES_LOG_MESSAGE)).toEqual([
        {
          message: EXCLUDED_CANDIDATES_LOG_MESSAGE,
          reason: "提案の候補製品に載っていない製品の活用案",
          detail: `${BUSINESS_PRODUCT_ID} ${MASTER_IDS.packingProcess}`,
          businessId: MASTER_IDS.business,
        },
      ]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: AI_PICKS_NO_CANDIDATE_OR_IDEA,
          When: [FIRST_DIAGNOSIS_WHEN],
          Then: "警告ログ『AI が挙げた候補製品または活用案が条件を満たさないため、診断結果から除いた』は出力されない",
        },
      ],
    },
    async () => {
      await postFirstDiagnosis();

      expect(readWarnLogs(EXCLUDED_CANDIDATES_LOG_MESSAGE)).toEqual([]);
    },
  );
});

describe("[本体:事業内容入力:診断の送信]診断の送信内容のバリデーション", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          When: [
            `診断 API に、${SHOP_AND_STRENGTH}、価値創出の固有プロセス『接客する』の回答を、強みごとの回答なしで指定して、間接業務『経費精算』の回答（専任 2 人、システムの割合 0%、困りごと『手作業が多い』）、間接業務『採用』の回答（専任・兼任ともに空欄、システムの割合 0%、困りごと『手作業が多い』）を指定して呼び出す`,
          ],
          Then: "診断 API の応答は、ステータス 200 になる",
        },
      ],
    },
    async () => {
      const response = await postJson(
        "/api/diagnoses",
        buildDiagnoseRequestBody({
          valueCreationProcesses: [{ ...createValueCreationAnswer(MASTER_IDS.serviceProcess), answers: [] }],
          indirectTasks: [
            toRequestBody(createIndirectTaskAnswer(MASTER_IDS.expenseTask, 2)),
            toRequestBody(createIndirectTaskAnswer(MASTER_IDS.recruitTask, undefined)),
          ],
        }),
      );

      expect(response.status).toBe(200);
    },
  );
});

describe("[本体:診断の利用上限]AI を呼ぶ操作の回数の上限", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["境界値"],
      steps: [
        {
          Given: "接続元ごとの利用上限が設定されているとき",
          When: CLIENT_LIMIT_DIAGNOSIS_WHEN,
          Then: "最後の診断 API の応答は、ステータス 429 のエラーになる",
        },
      ],
    },
    async () => {
      await postDiagnosisFrom("203.0.113.1");
      await postDiagnosisFrom("203.0.113.1");

      const response = await postDiagnosisFrom("203.0.113.1");

      expect(response.status).toBe(429);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["境界値"],
      steps: [
        {
          Given: "接続元ごとの利用上限が設定されているとき",
          When: CLIENT_LIMIT_DIAGNOSIS_WHEN,
          Then: `最後の診断 API の応答は、エラー『${CLIENT_LIMIT_MESSAGE}』になる`,
        },
      ],
    },
    async () => {
      await postDiagnosisFrom("203.0.113.1");
      await postDiagnosisFrom("203.0.113.1");

      const response = await postDiagnosisFrom("203.0.113.1");

      expect(await response.json()).toEqual({
        error: { code: "client_daily_limit_reached", message: CLIENT_LIMIT_MESSAGE },
      });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["境界値"],
      steps: [
        {
          Given: "全体の利用上限が設定されているとき",
          When: GLOBAL_LIMIT_DIAGNOSIS_WHEN,
          Then: `最後の診断 API の応答は、エラー『${GLOBAL_LIMIT_MESSAGE}』になる`,
        },
      ],
    },
    async () => {
      for (const clientAddress of ["203.0.113.1", "203.0.113.2", "203.0.113.3", "203.0.113.4", "203.0.113.5"]) {
        await postDiagnosisFrom(clientAddress);
      }

      const response = await postDiagnosisFrom("203.0.113.100");

      expect(await response.json()).toEqual({
        error: { code: "global_daily_limit_reached", message: GLOBAL_LIMIT_MESSAGE },
      });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["エッジケース"],
      steps: [
        {
          When: [
            `接続元のアドレスのヘッダー『cf-connecting-ip』を付けずに、診断 API に、${SHOP_AND_STRENGTH}を指定して呼び出す`,
          ],
          Then: "ステータス 500 のエラーが返る",
        },
      ],
    },
    async () => {
      const response = await postJson("/api/diagnoses", buildDiagnoseRequestBody(), {});

      expect(response.status).toBe(500);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["エッジケース"],
      steps: [
        {
          When: [
            `接続元のアドレスのヘッダー『cf-connecting-ip』を付けずに、診断 API に、${SHOP_AND_STRENGTH}を指定して呼び出す`,
          ],
          Then: `エラー『${INTERNAL_ERROR_MESSAGE}』が返る`,
        },
      ],
    },
    async () => {
      const response = await postJson("/api/diagnoses", buildDiagnoseRequestBody(), {});

      expect(await response.json()).toMatchObject({
        error: { code: "internal_error", message: INTERNAL_ERROR_MESSAGE },
      });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["境界値"],
      steps: [
        {
          Given: "接続元ごとの利用上限が設定されているとき",
          When: CLIENT_LIMIT_QUESTIONS_WHEN,
          Then: "最後の質問生成 API の応答は、ステータス 429 のエラーになる",
        },
      ],
    },
    async () => {
      setQuestionDraft();
      await postQuestionsFrom("203.0.113.1");
      await postQuestionsFrom("203.0.113.1");
      harness.questionGenerator.failure = new AiUnavailableError("呼び出してはいけない");

      const response = await postQuestionsFrom("203.0.113.1");

      expect(response.status).toBe(429);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["境界値"],
      steps: [
        {
          Given: "接続元ごとの利用上限が設定されているとき",
          When: CLIENT_LIMIT_QUESTIONS_WHEN,
          Then: `最後の質問生成 API の応答は、エラー『${CLIENT_LIMIT_MESSAGE}』になる`,
        },
      ],
    },
    async () => {
      setQuestionDraft();
      await postQuestionsFrom("203.0.113.1");
      await postQuestionsFrom("203.0.113.1");
      harness.questionGenerator.failure = new AiUnavailableError("呼び出してはいけない");

      const response = await postQuestionsFrom("203.0.113.1");

      expect(await response.json()).toMatchObject({
        error: { code: "client_daily_limit_reached", message: CLIENT_LIMIT_MESSAGE },
      });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["境界値"],
      steps: [
        {
          Given: "全体の利用上限が設定されているとき",
          When: GLOBAL_LIMIT_PROCESS_LINKS_WHEN,
          Then: "最後のプロセスのつながり API の応答は、ステータス 429 のエラーになる",
        },
      ],
    },
    async () => {
      for (const clientAddress of ["203.0.113.1", "203.0.113.2", "203.0.113.3", "203.0.113.4", "203.0.113.5"]) {
        await postDiagnosisFrom(clientAddress);
      }

      const response = await postJson(
        "/api/process-links",
        {
          businessId: MASTER_IDS.business,
          valueCreationProcesses: [createValueCreationAnswer(MASTER_IDS.serviceProcess)],
          laborSavingProcesses: [
            { processId: MASTER_IDS.accountingProcess, systemization: createSystemizationWithSystemPercent(20) },
          ],
        },
        { "cf-connecting-ip": "203.0.113.100" },
      );

      expect(response.status).toBe(429);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["境界値"],
      steps: [
        {
          Given: "全体の利用上限が設定されているとき",
          When: GLOBAL_LIMIT_PROCESS_LINKS_WHEN,
          Then: `最後のプロセスのつながり API の応答は、エラー『${GLOBAL_LIMIT_MESSAGE}』になる`,
        },
      ],
    },
    async () => {
      for (const clientAddress of ["203.0.113.1", "203.0.113.2", "203.0.113.3", "203.0.113.4", "203.0.113.5"]) {
        await postDiagnosisFrom(clientAddress);
      }

      const response = await postJson(
        "/api/process-links",
        {
          businessId: MASTER_IDS.business,
          valueCreationProcesses: [createValueCreationAnswer(MASTER_IDS.serviceProcess)],
          laborSavingProcesses: [
            { processId: MASTER_IDS.accountingProcess, systemization: createSystemizationWithSystemPercent(20) },
          ],
        },
        { "cf-connecting-ip": "203.0.113.100" },
      );

      expect(await response.json()).toMatchObject({
        error: { code: "global_daily_limit_reached", message: GLOBAL_LIMIT_MESSAGE },
      });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          Given: "接続元ごとの利用上限が設定されているとき",
          When: [
            `同じ接続元から、診断 API に、${SHOP_AND_STRENGTH}を指定して、利用上限の回数だけ呼び出す`,
            `別の接続元『203.0.113.2』から、診断 API に、${SHOP_AND_STRENGTH}を指定して呼び出す`,
          ],
          Then: "最後の診断 API の応答は、ステータス 200 になる",
        },
      ],
    },
    async () => {
      await postDiagnosisFrom("203.0.113.1");
      await postDiagnosisFrom("203.0.113.1");

      const response = await postDiagnosisFrom("203.0.113.2");

      expect(response.status).toBe(200);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["境界値"],
      steps: [
        {
          Given: "固有プロセス『経理処理をする』が、省力化の固有プロセスとして登録されているとき",
          When: [
            "同じ接続元から、質問生成 API に、ビジネス『小売店』、強み『対応が早い』、省力化の固有プロセス『経理処理をする』を指定して、利用上限の回数より多く呼び出す",
            GENERATE_QUESTIONS_WHEN,
          ],
          Then: "最後の質問生成 API の応答は、ステータス 200 になる",
        },
      ],
    },
    async () => {
      setQuestionDraft();
      for (let attempt = 0; attempt <= TEST_DAILY_LIMITS.perClient; attempt += 1) {
        await postJson("/api/questions", { ...questionsRequest, processIds: [MASTER_IDS.accountingProcess] });
      }

      const response = await postQuestionsFrom("203.0.113.1");

      expect(response.status).toBe(200);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["境界値", "回復確認"],
      steps: [
        {
          Given: "接続元ごとの利用上限が設定され、現在が日本時間 2026-12-11 23:59:59.999 のとき",
          When: [
            `同じ接続元から、診断 API に、${SHOP_AND_STRENGTH}を指定して、利用上限の回数だけ呼び出す`,
            `同じ接続元から、診断 API に、${SHOP_AND_STRENGTH}を指定して呼び出す`,
          ],
          Then: "最後の診断 API の応答は、ステータス 429 のエラーになる",
        },
        {
          When: [
            "日本時間 2026-12-12 00:00:00.000 になるまで待つ",
            `同じ接続元から、診断 API に、${SHOP_AND_STRENGTH}を指定して呼び出す`,
          ],
          Then: "診断 API の応答は、ステータス 200 になる",
        },
      ],
    },
    async () => {
      harness.clock.current = new FixedClock(new Date("2026-12-11T14:59:59.999Z"));
      await postDiagnosisFrom("203.0.113.1");
      await postDiagnosisFrom("203.0.113.1");
      expect((await postDiagnosisFrom("203.0.113.1")).status).toBe(429);

      harness.clock.current = new FixedClock(new Date("2026-12-11T15:00:00.000Z"));
      const response = await postDiagnosisFrom("203.0.113.1");

      expect(response.status).toBe(200);
    },
  );
});

const DAILY_LIMIT_STATUS_PATH = "/api/daily-limit-status";
const DIAGNOSIS_CALL_WHEN = `同じ接続元から、診断 API に、${SHOP_AND_STRENGTH}を指定して呼び出す`;
const REACHED_NOTHING = "その日の AI を呼ぶ操作の回数が、全体の利用上限にも接続元ごとの利用上限にも達していないとき";
const REACHED_GLOBAL_ONLY = "その日の AI を呼ぶ操作の回数が、全体の利用上限にだけ達しているとき";
const REACHED_CLIENT_ONLY = "その日の AI を呼ぶ操作の回数が、接続元ごとの利用上限にだけ達しているとき";
const NEXT_DAY_INSTANT = new Date("2026-12-12T10:00:00.000Z");

function getDailyLimitStatus(headers: Record<string, string> = { "cf-connecting-ip": CLIENT_ADDRESS }) {
  return app.request(DAILY_LIMIT_STATUS_PATH, { headers });
}

async function reachGlobalLimitOnly() {
  for (const clientAddress of ["203.0.113.1", "203.0.113.2", "203.0.113.3", "203.0.113.4", "203.0.113.5"]) {
    await postDiagnosisFrom(clientAddress);
  }
}

async function reachClientLimitOnly() {
  await postDiagnosisFrom(CLIENT_ADDRESS);
  await postDiagnosisFrom(CLIENT_ADDRESS);
}

function moveToNextDay() {
  harness.clock.current = new FixedClock(NEXT_DAY_INSTANT);
}

describe("[本体:診断の利用上限]利用上限の確認", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: REACHED_NOTHING,
          When: ["利用上限の確認 API を呼び出す"],
          Then: "上限に達していないことを示す応答が返る",
        },
      ],
    },
    async () => {
      const response = await getDailyLimitStatus();

      expect(await response.json()).toEqual({ hasReachedDailyLimit: false });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["回復確認"],
      steps: [
        {
          Given: REACHED_GLOBAL_ONLY,
          When: ["利用上限の確認 API を呼び出す"],
          Then: "全体の利用上限に達したことを示す応答が返る",
        },
        {
          When: ["日付が日本時間 2026-12-12 になるまで待つ", "利用上限の確認 API を呼び出す"],
          Then: "上限に達していないことを示す応答が返る",
        },
      ],
    },
    async () => {
      await reachGlobalLimitOnly();
      const reached = await getDailyLimitStatus();
      expect(await reached.json()).toMatchObject({
        hasReachedDailyLimit: true,
        code: "global_daily_limit_reached",
      });

      moveToNextDay();
      const recovered = await getDailyLimitStatus();

      expect(await recovered.json()).toEqual({ hasReachedDailyLimit: false });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      steps: [
        {
          Given: REACHED_GLOBAL_ONLY,
          When: ["利用上限の確認 API を呼び出す"],
          Then: `応答のメッセージは、『${GLOBAL_LIMIT_MESSAGE}』になる`,
        },
      ],
    },
    async () => {
      await reachGlobalLimitOnly();

      const response = await getDailyLimitStatus();

      expect(await response.json()).toMatchObject({ message: GLOBAL_LIMIT_MESSAGE });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      steps: [
        {
          Given: REACHED_GLOBAL_ONLY,
          When: ["利用上限の確認 API を呼び出す"],
          Then: "応答のステータスは 200 になる",
        },
      ],
    },
    async () => {
      await reachGlobalLimitOnly();

      const response = await getDailyLimitStatus();

      expect(response.status).toBe(200);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["回復確認"],
      steps: [
        {
          Given: REACHED_CLIENT_ONLY,
          When: ["利用上限の確認 API を呼び出す"],
          Then: "接続元ごとの利用上限に達したことを示す応答が返る",
        },
        {
          When: ["日付が日本時間 2026-12-12 になるまで待つ", "利用上限の確認 API を呼び出す"],
          Then: "上限に達していないことを示す応答が返る",
        },
      ],
    },
    async () => {
      await reachClientLimitOnly();
      const reached = await getDailyLimitStatus();
      expect(await reached.json()).toMatchObject({
        hasReachedDailyLimit: true,
        code: "client_daily_limit_reached",
      });

      moveToNextDay();
      const recovered = await getDailyLimitStatus();

      expect(await recovered.json()).toEqual({ hasReachedDailyLimit: false });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      steps: [
        {
          Given: REACHED_CLIENT_ONLY,
          When: ["利用上限の確認 API を呼び出す"],
          Then: `応答のメッセージは、『${CLIENT_LIMIT_MESSAGE}』になる`,
        },
      ],
    },
    async () => {
      await reachClientLimitOnly();

      const response = await getDailyLimitStatus();

      expect(await response.json()).toMatchObject({ message: CLIENT_LIMIT_MESSAGE });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["エッジケース", "回復確認"],
      steps: [
        {
          When: ["接続元のアドレスのヘッダー『cf-connecting-ip』を付けずに、利用上限の確認 API を呼び出す"],
          Then: "ステータス 500 のエラーが返る",
        },
        {
          When: ["接続元のアドレスのヘッダー『cf-connecting-ip』を付けて、利用上限の確認 API を呼び出す"],
          Then: "応答のステータスは 200 になる",
        },
      ],
    },
    async () => {
      const failed = await getDailyLimitStatus({});
      expect(failed.status).toBe(500);

      const recovered = await getDailyLimitStatus();

      expect(recovered.status).toBe(200);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["エッジケース"],
      steps: [
        {
          When: ["接続元のアドレスのヘッダー『cf-connecting-ip』を付けずに、利用上限の確認 API を呼び出す"],
          Then: `エラー『${DAILY_LIMIT_STATUS_ERROR_MESSAGE}』が返る`,
        },
      ],
    },
    async () => {
      const response = await getDailyLimitStatus({});

      expect(await response.json()).toMatchObject({ error: { message: DAILY_LIMIT_STATUS_ERROR_MESSAGE } });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          Given: "接続元ごとの利用上限が 2 回のとき",
          When: [DIAGNOSIS_CALL_WHEN, "同じ接続元から、利用上限の確認 API を 3 回呼び出す", DIAGNOSIS_CALL_WHEN],
          Then: "最後の診断 API の応答は、ステータス 200 になる",
        },
      ],
    },
    async () => {
      await postDiagnosisFrom(CLIENT_ADDRESS);
      await getDailyLimitStatus();
      await getDailyLimitStatus();
      await getDailyLimitStatus();

      const response = await postDiagnosisFrom(CLIENT_ADDRESS);

      expect(response.status).toBe(200);
    },
  );
});
