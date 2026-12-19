import { describe, expect } from "vitest";
import { defineCase } from "../test/defineCase";
import { createTestId } from "../test/testId";
import { AiOutputInvalidError } from "./errors";
import { type QuestionDraft, resolveGeneratedQuestions } from "./question";

const PROCESS_A = { id: createTestId(1), name: "接客する" };
const PROCESS_B = { id: createTestId(2), name: "梱包する" };
const STRENGTHS = ["対応が早い", "品質が高い"];

const generateWith = (questions: string) =>
  `固有プロセス『接客する』『梱包する』と、強み『対応が早い』『品質が高い』と、${questions}を指定して、質問を生成する`;
const ALL_FOUR_UNORDERED = generateWith(
  "固有プロセス 2 件と強み 2 件の全 4 通りを、『梱包で、品質の高さを保つために何をしていますか』『接客で、対応の早さを保つために何をしていますか』『梱包で、対応の早さを保つために何をしていますか』『接客で、品質の高さを保つために何をしていますか』の順に並べた、AI の質問 4 件",
);

const ANSWER_EXAMPLE = "注文が入ったら 30 分以内に連絡している";

const A_QUICK: QuestionDraft = {
  processId: PROCESS_A.id,
  strengthIndex: 0,
  question: "接客で、対応の早さを保つために何をしていますか",
  answerExample: ANSWER_EXAMPLE,
};
const A_QUALITY: QuestionDraft = {
  processId: PROCESS_A.id,
  strengthIndex: 1,
  question: "接客で、品質の高さを保つために何をしていますか",
  answerExample: ANSWER_EXAMPLE,
};
const B_QUICK: QuestionDraft = {
  processId: PROCESS_B.id,
  strengthIndex: 0,
  question: "梱包で、対応の早さを保つために何をしていますか",
  answerExample: ANSWER_EXAMPLE,
};
const B_QUALITY: QuestionDraft = {
  processId: PROCESS_B.id,
  strengthIndex: 1,
  question: "梱包で、品質の高さを保つために何をしていますか",
  answerExample: ANSWER_EXAMPLE,
};

describe("[本体:事業内容入力:事業部門]質問の生成", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [ALL_FOUR_UNORDERED],
          Then: "質問は、固有プロセス『接客する』の強み『対応が早い』、固有プロセス『接客する』の強み『品質が高い』、固有プロセス『梱包する』の強み『対応が早い』、固有プロセス『梱包する』の強み『品質が高い』の順に並ぶ",
        },
      ],
    },
    () => {
      const drafts = [B_QUALITY, A_QUICK, B_QUICK, A_QUALITY];

      const { questions } = resolveGeneratedQuestions([PROCESS_A, PROCESS_B], STRENGTHS, drafts);

      expect(questions.map((question) => question.question)).toEqual([
        A_QUICK.question,
        A_QUALITY.question,
        B_QUICK.question,
        B_QUALITY.question,
      ]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [ALL_FOUR_UNORDERED],
          Then: "質問『接客で、対応の早さを保つために何をしていますか』『梱包で、対応の早さを保つために何をしていますか』の強みは『対応が早い』、質問『接客で、品質の高さを保つために何をしていますか』『梱包で、品質の高さを保つために何をしていますか』の強みは『品質が高い』になる",
        },
      ],
    },
    () => {
      const drafts = [B_QUALITY, A_QUICK, B_QUICK, A_QUALITY];

      const { questions } = resolveGeneratedQuestions([PROCESS_A, PROCESS_B], STRENGTHS, drafts);

      expect(Object.fromEntries(questions.map((question) => [question.question, question.strength]))).toEqual({
        [A_QUICK.question]: "対応が早い",
        [A_QUALITY.question]: "品質が高い",
        [B_QUICK.question]: "対応が早い",
        [B_QUALITY.question]: "品質が高い",
      });
    },
  );

  const WITHOUT_PACKING_QUALITY = generateWith(
    "固有プロセス 2 件と強み 2 件の全 4 通りのうち、固有プロセス『梱包する』と強み『品質が高い』の質問が無い、AI の質問 3 件",
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["件数・有無"],
      steps: [
        {
          When: [WITHOUT_PACKING_QUALITY],
          Then: "質問は、固有プロセス『接客する』の強み『対応が早い』、固有プロセス『接客する』の強み『品質が高い』、固有プロセス『梱包する』の強み『対応が早い』の順に 3 件になる",
        },
      ],
    },
    () => {
      const { questions } = resolveGeneratedQuestions([PROCESS_A, PROCESS_B], STRENGTHS, [A_QUICK, A_QUALITY, B_QUICK]);

      expect(questions.map((question) => question.question)).toEqual([
        A_QUICK.question,
        A_QUALITY.question,
        B_QUICK.question,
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
          When: [WITHOUT_PACKING_QUALITY],
          Then: "質問を作れなかった組は、固有プロセス『梱包する』と強み『品質が高い』の 1 組になる",
        },
      ],
    },
    () => {
      const { missingPairs } = resolveGeneratedQuestions([PROCESS_A, PROCESS_B], STRENGTHS, [
        A_QUICK,
        A_QUALITY,
        B_QUICK,
      ]);

      expect(missingPairs).toEqual([{ processId: PROCESS_B.id, strengthIndex: 1 }]);
    },
  );

  const invalidQuestionCases = [
    {
      when: generateWith("全 4 通りに、固有プロセス『接客する』と強み『対応が早い』の質問を重ねた、AI の質問 5 件"),
      viewpoints: [],
      expected: "AI の質問に、同じ固有プロセスと強みの組の質問が重複していることを示すエラーになる",
      message: "同じプロセスと強みの組の質問が重複している",
      drafts: [A_QUICK, A_QUALITY, B_QUICK, B_QUALITY, A_QUICK],
    },
    {
      when: generateWith("全 4 通りに、固有プロセス『接客する』の 3 件目の強みについての質問を加えた、AI の質問 5 件"),
      viewpoints: ["境界値"],
      expected: "AI の質問に、質問を求めていない固有プロセスまたは強みの質問が含まれていることを示すエラーになる",
      message: "質問が、対象外のプロセスまたは強みを指している",
      drafts: [A_QUICK, A_QUALITY, B_QUICK, B_QUALITY, { ...A_QUICK, strengthIndex: 2 }],
    },
    {
      when: generateWith("全 4 通りに、質問を求めていない固有プロセスの質問を加えた、AI の質問 5 件"),
      viewpoints: [],
      expected: "AI の質問に、質問を求めていない固有プロセスまたは強みの質問が含まれていることを示すエラーになる",
      message: "質問が、対象外のプロセスまたは強みを指している",
      drafts: [A_QUICK, A_QUALITY, B_QUICK, B_QUALITY, { ...A_QUICK, processId: createTestId(99) }],
    },
  ] as const;

  for (const row of invalidQuestionCases) {
    defineCase(
      {
        種別: "単体テスト",
        正常異常: "異常系",
        観点: row.viewpoints,
        steps: [{ When: [row.when], Then: row.expected }],
      },
      () => {
        const resolveDrafts = () => resolveGeneratedQuestions([PROCESS_A, PROCESS_B], STRENGTHS, row.drafts);

        expect(resolveDrafts).toThrow(AiOutputInvalidError);
        expect(resolveDrafts).toThrow(row.message);
      },
    );
  }
});
