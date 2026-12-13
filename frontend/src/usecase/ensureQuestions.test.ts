import type { GeneratedQuestion } from "@uchino-dx/api-contract";
import { describe, expect } from "vitest";
import { ApiRequestError } from "../domain/apiError";
import { createInitialDraft, type InputDraft } from "../domain/draft";
import { defineCase } from "../test/defineCase";
import { createFakeDiagnosisApi } from "../test/fakeDiagnosisApi";
import { ensureQuestions } from "./ensureQuestions";

const QUESTION_MACHINING = "加工方法を決めるとき、短納期のために何を工夫していますか";
const QUESTION_MACHINING_REVISED = "加工方法を決めるとき、納期を守るために何を工夫していますか";
const QUESTION_ESTIMATE = "見積・納期を回答するとき、短納期のために何を工夫していますか";

function buildDraft(overrides: Partial<InputDraft>): InputDraft {
  return { ...createInitialDraft(), businessId: "biz-metal", strengths: ["短納期", "", ""], ...overrides };
}

function buildQuestion(processId: string, question: string): GeneratedQuestion {
  return { processId, strength: "短納期", question, answerExample: "回答例" };
}

function buildGeneratingApi(questions: readonly GeneratedQuestion[]) {
  return createFakeDiagnosisApi({
    generateQuestions: async () => [...questions],
  });
}

const GIVEN_STRENGTH = "強み『短納期』を入力済みで";
const GIVEN_NO_QUESTIONS = "質問が0件のとき";
const GIVEN_MACHINING_ASKED = `${GIVEN_STRENGTH}、固有プロセス『加工方法を決定する』と強み『短納期』の質問『${QUESTION_MACHINING}』があるとき`;
const GIVEN_AI_MACHINING = `${GIVEN_STRENGTH}、質問が0件で、AI が、固有プロセス『加工方法を決定する』と強み『短納期』の質問『${QUESTION_MACHINING}』を生成するとき`;
const GIVEN_AI_BOTH = `${GIVEN_STRENGTH}、固有プロセス『加工方法を決定する』と強み『短納期』の質問『${QUESTION_MACHINING}』があり、AI が、固有プロセス『加工方法を決定する』と強み『短納期』の質問『${QUESTION_MACHINING_REVISED}』と、固有プロセス『見積・納期回答』と強み『短納期』の質問『${QUESTION_ESTIMATE}』を生成するとき`;
const WHEN_NONE = "価値創出の固有プロセスを1件も選ばずに、強みごとの質問を用意する";
const WHEN_MACHINING = "価値創出の固有プロセス『加工方法を決定する』を選んで、強みごとの質問を用意する";
const WHEN_BOTH = "価値創出の固有プロセス『加工方法を決定する』『見積・納期回答』を選んで、強みごとの質問を用意する";

describe("[本体:事業内容入力:事業部門]不足している質問の生成", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [{ Given: GIVEN_NO_QUESTIONS, When: [WHEN_NONE], Then: "質問は0件になる" }],
    },
    async () => {
      const questions = await ensureQuestions({
        api: createFakeDiagnosisApi({}),
        draft: buildDraft({}),
        valueCreationProcessIds: [],
      });
      expect(questions).toEqual([]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: GIVEN_AI_MACHINING,
          When: [WHEN_MACHINING],
          Then: `質問は『${QUESTION_MACHINING}』の1件になる`,
        },
      ],
    },
    async () => {
      const questions = await ensureQuestions({
        api: buildGeneratingApi([buildQuestion("process-machining", QUESTION_MACHINING)]),
        draft: buildDraft({}),
        valueCreationProcessIds: ["process-machining"],
      });
      expect(questions.map((question) => question.question)).toEqual([QUESTION_MACHINING]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: GIVEN_MACHINING_ASKED,
          When: [WHEN_MACHINING],
          Then: `質問は『${QUESTION_MACHINING}』のまま変わらない`,
        },
      ],
    },
    async () => {
      const existing = [buildQuestion("process-machining", QUESTION_MACHINING)];
      const questions = await ensureQuestions({
        api: createFakeDiagnosisApi({}),
        draft: buildDraft({ questions: existing }),
        valueCreationProcessIds: ["process-machining"],
      });
      expect(questions).toEqual(existing);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: GIVEN_AI_BOTH,
          When: [WHEN_BOTH],
          Then: `固有プロセス『加工方法を決定する』の質問は『${QUESTION_MACHINING}』のまま変わらない`,
        },
      ],
    },
    async () => {
      const questions = await ensureQuestions({
        api: buildGeneratingApi([
          buildQuestion("process-machining", QUESTION_MACHINING_REVISED),
          buildQuestion("process-estimate", QUESTION_ESTIMATE),
        ]),
        draft: buildDraft({ questions: [buildQuestion("process-machining", QUESTION_MACHINING)] }),
        valueCreationProcessIds: ["process-machining", "process-estimate"],
      });
      expect(questions.filter((question) => question.processId === "process-machining").map((q) => q.question)).toEqual(
        [QUESTION_MACHINING],
      );
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: GIVEN_AI_BOTH,
          When: [WHEN_BOTH],
          Then: `固有プロセス『見積・納期回答』の質問『${QUESTION_ESTIMATE}』が足される`,
        },
      ],
    },
    async () => {
      const questions = await ensureQuestions({
        api: buildGeneratingApi([
          buildQuestion("process-machining", QUESTION_MACHINING_REVISED),
          buildQuestion("process-estimate", QUESTION_ESTIMATE),
        ]),
        draft: buildDraft({ questions: [buildQuestion("process-machining", QUESTION_MACHINING)] }),
        valueCreationProcessIds: ["process-machining", "process-estimate"],
      });
      expect(questions.filter((question) => question.processId === "process-estimate").map((q) => q.question)).toEqual([
        QUESTION_ESTIMATE,
      ]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: `${GIVEN_STRENGTH}、質問が0件で、全体の1日の利用上限に達しているとき`,
          When: [WHEN_MACHINING],
          Then: "全体の1日の利用上限に達したことを示すエラーになる",
        },
      ],
    },
    async () => {
      const api = createFakeDiagnosisApi({
        generateQuestions: async () => {
          throw new ApiRequestError("global_daily_limit_reached", "上限");
        },
      });
      await expect(
        ensureQuestions({ api, draft: buildDraft({}), valueCreationProcessIds: ["process-machining"] }),
      ).rejects.toMatchObject({ code: "global_daily_limit_reached" });
    },
  );
});
