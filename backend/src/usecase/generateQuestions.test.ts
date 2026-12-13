import { beforeEach, describe, expect } from "vitest";
import {
  AiOutputInvalidError,
  AiUnavailableError,
  BusinessNotFoundError,
  DailyLimitReachedError,
  InvalidDiagnosisRequestError,
} from "../domain/errors";
import { defineCase } from "../test/defineCase";
import { createDiagnosisHarness, MASTER_IDS } from "../test/diagnosisHarness";
import type { GenerateQuestionsInput } from "./generateQuestions";

let harness: ReturnType<typeof createDiagnosisHarness>;

const CLIENT = "203.0.113.1";

function generateQuestions(input: GenerateQuestionsInput) {
  return harness.generateQuestions(input, CLIENT);
}

beforeEach(() => {
  harness = createDiagnosisHarness();
});

const QUALITY_QUESTION = "接客で、品質の高さを保つために何をしていますか";
const QUALITY_ANSWER_EXAMPLE = "接客の後に、仕上がりを必ず二人で確認しています";
const SPEED_QUESTION = "接客で、対応の早さを保つために何をしていますか";
const SPEED_ANSWER_EXAMPLE = "注文を受けたら、その日のうちに返事をしています";

function stubQualityQuestionFirst() {
  harness.questionGenerator.drafts = [
    {
      processId: MASTER_IDS.serviceProcess,
      strengthIndex: 1,
      question: QUALITY_QUESTION,
      answerExample: QUALITY_ANSWER_EXAMPLE,
    },
    {
      processId: MASTER_IDS.serviceProcess,
      strengthIndex: 0,
      question: SPEED_QUESTION,
      answerExample: SPEED_ANSWER_EXAMPLE,
    },
  ];
}

function generateQuestionsForTwoStrengths() {
  return generateQuestions({
    businessId: MASTER_IDS.business,
    strengths: ["対応が早い", "品質が高い"],
    processIds: [MASTER_IDS.serviceProcess],
  });
}

describe("[本体:事業内容入力:事業部門]質問の生成", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "AI が、強み『品質が高い』の質問を先に、強み『対応が早い』の質問を後に返すとき",
          When: ["強み『対応が早い』『品質が高い』と、固有プロセス『接客する』を指定して質問を生成する"],
          Then: "質問が、強み『対応が早い』『品質が高い』の順に並ぶ",
        },
      ],
    },
    async () => {
      stubQualityQuestionFirst();

      const questions = await generateQuestionsForTwoStrengths();

      expect(questions.map((question) => question.strength)).toEqual(["対応が早い", "品質が高い"]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given:
            "AI が、強み『品質が高い』の質問を先に、強み『対応が早い』の質問『接客で、対応の早さを保つために何をしていますか』と回答例『注文を受けたら、その日のうちに返事をしています』を後に返すとき",
          When: ["強み『対応が早い』『品質が高い』と、固有プロセス『接客する』を指定して質問を生成する"],
          Then: "固有プロセス『接客する』の強み『対応が早い』の質問は『接客で、対応の早さを保つために何をしていますか』、回答例は『注文を受けたら、その日のうちに返事をしています』になる",
        },
      ],
    },
    async () => {
      stubQualityQuestionFirst();

      const questions = await generateQuestionsForTwoStrengths();

      expect(questions.find((question) => question.strength === "対応が早い")).toEqual({
        processId: MASTER_IDS.serviceProcess,
        strength: "対応が早い",
        question: SPEED_QUESTION,
        answerExample: SPEED_ANSWER_EXAMPLE,
      });
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given:
            "AI が、強み『品質が高い』の質問『接客で、品質の高さを保つために何をしていますか』と回答例『接客の後に、仕上がりを必ず二人で確認しています』を先に、強み『対応が早い』の質問を後に返すとき",
          When: ["強み『対応が早い』『品質が高い』と、固有プロセス『接客する』を指定して質問を生成する"],
          Then: "固有プロセス『接客する』の強み『品質が高い』の質問は『接客で、品質の高さを保つために何をしていますか』、回答例は『接客の後に、仕上がりを必ず二人で確認しています』になる",
        },
      ],
    },
    async () => {
      stubQualityQuestionFirst();

      const questions = await generateQuestionsForTwoStrengths();

      expect(questions.find((question) => question.strength === "品質が高い")).toEqual({
        processId: MASTER_IDS.serviceProcess,
        strength: "品質が高い",
        question: QUALITY_QUESTION,
        answerExample: QUALITY_ANSWER_EXAMPLE,
      });
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: "ビジネス『卸売店』が登録されていないとき",
          When: ["ビジネス『卸売店』を指定して質問を生成する"],
          Then: "ビジネスが見つからないエラーになる",
        },
      ],
    },
    async () => {
      await expect(
        generateQuestions({
          businessId: MASTER_IDS.unknownBusiness,
          strengths: ["対応が早い"],
          processIds: [MASTER_IDS.serviceProcess],
        }),
      ).rejects.toThrow(BusinessNotFoundError);
    },
  );

  const invalidInputCases = [
    {
      step: {
        Given: "固有プロセス『経理処理をする』が、省力化の固有プロセスとして登録されているとき",
        When: ["固有プロセス『経理処理をする』を指定して質問を生成する"],
        Then: "診断の対象にない固有プロセスが指定されたことを示すエラーになる",
      },
      viewpoints: ["同値分割"],
      processIds: [MASTER_IDS.accountingProcess],
      message: "診断の対象にない",
    },
    {
      step: {
        When: ["固有プロセスを 1 つも指定せずに質問を生成する"],
        Then: "質問を作る固有プロセスが選ばれていないことを示すエラーになる",
      },
      viewpoints: ["件数・有無"],
      processIds: [],
      message: "質問を作るプロセスが選ばれていない",
    },
  ] as const;

  for (const row of invalidInputCases) {
    defineCase({ 種別: "単体テスト", 正常異常: "異常系", 観点: row.viewpoints, steps: [row.step] }, async () => {
      const attempt = generateQuestions({
        businessId: MASTER_IDS.business,
        strengths: ["対応が早い"],
        processIds: [...row.processIds],
      });

      await expect(attempt).rejects.toThrow(InvalidDiagnosisRequestError);
      await expect(attempt).rejects.toThrow(row.message);
    });
  }

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗", "回復確認"],
      steps: [
        {
          Given: "AI を呼び出せないとき",
          When: ["強み『対応が早い』と、固有プロセス『接客する』を指定して質問を生成する"],
          Then: "AI が利用できないことを示すエラーになる",
        },
        {
          Given:
            "AI を呼び出せて、強み『対応が早い』の質問『接客で、対応の早さを保つために何をしていますか』と回答例『注文を受けたら、その日のうちに返事をしています』を返すとき",
          When: ["強み『対応が早い』と、固有プロセス『接客する』を指定して質問を生成する"],
          Then: "固有プロセス『接客する』の強み『対応が早い』の質問は『接客で、対応の早さを保つために何をしていますか』、回答例は『注文を受けたら、その日のうちに返事をしています』になる",
        },
      ],
    },
    async () => {
      const input = {
        businessId: MASTER_IDS.business,
        strengths: ["対応が早い"],
        processIds: [MASTER_IDS.serviceProcess],
      };
      harness.questionGenerator.failure = new AiUnavailableError("接続できない");
      await expect(generateQuestions(input)).rejects.toThrow(AiUnavailableError);

      harness.questionGenerator.failure = undefined;
      harness.questionGenerator.drafts = [
        {
          processId: MASTER_IDS.serviceProcess,
          strengthIndex: 0,
          question: SPEED_QUESTION,
          answerExample: SPEED_ANSWER_EXAMPLE,
        },
      ];
      await expect(generateQuestions(input)).resolves.toEqual([
        {
          processId: MASTER_IDS.serviceProcess,
          strength: "対応が早い",
          question: SPEED_QUESTION,
          answerExample: SPEED_ANSWER_EXAMPLE,
        },
      ]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: "AI が、質問を 1 問も返さないとき",
          When: ["強み『対応が早い』と、固有プロセス『接客する』を指定して質問を生成する"],
          Then: "AI の質問に、質問が無い固有プロセスと強みの組があることを示すエラーになる",
        },
      ],
    },
    async () => {
      harness.questionGenerator.drafts = [];

      const attempt = generateQuestions({
        businessId: MASTER_IDS.business,
        strengths: ["対応が早い"],
        processIds: [MASTER_IDS.serviceProcess],
      });

      await expect(attempt).rejects.toThrow(AiOutputInvalidError);
      await expect(attempt).rejects.toThrow("プロセスと強みの組の質問が無い");
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["境界値", "外部依存の失敗"],
      steps: [
        {
          Given: "AI を呼ぶ操作の回数が、接続元ごとの利用上限に達していて、質問生成の AI を呼び出せないとき",
          When: ["強み『対応が早い』と、固有プロセス『接客する』を指定して質問を生成する"],
          Then: "接続元ごとの利用上限に達したエラーになる",
        },
      ],
    },
    async () => {
      harness.consumeAiOperation.failure = new DailyLimitReachedError("client");
      harness.questionGenerator.failure = new AiUnavailableError("呼び出してはいけない");

      const attempt = generateQuestions({
        businessId: MASTER_IDS.business,
        strengths: ["対応が早い"],
        processIds: [MASTER_IDS.serviceProcess],
      });

      await expect(attempt).rejects.toThrow(DailyLimitReachedError);
      await expect(attempt).rejects.toMatchObject({ scope: "client" });
    },
  );
});
