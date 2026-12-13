import type { GeneratedQuestion } from "@uchino-dx/api-contract";
import { describe, expect } from "vitest";
import { defineCase } from "../test/defineCase";
import { findMissingQuestionPairs, mergeGeneratedQuestions } from "./questions";

const QUESTION_SHORT_LEAD_TIME = "加工方法を決めるとき、短納期のために何を工夫していますか";
const QUESTION_SHORT_LEAD_TIME_REVISED = "加工方法を決めるとき、納期を守るために何を工夫していますか";
const QUESTION_SMALL_LOT = "加工方法を決めるとき、小ロットに対応するために何を工夫していますか";

function buildQuestion(processId: string, strength: string, question: string): GeneratedQuestion {
  return { processId, strength, question, answerExample: "回答例" };
}

describe("[本体:事業内容入力:事業部門]質問が無い組み合わせの検出", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: "質問が0件のとき",
          When: [
            "強み『短納期』と、価値創出の固有プロセス『加工方法を決定する』『見積・納期回答』で、質問が無い固有プロセスと強みの組み合わせを調べる",
          ],
          Then: "質問が無い組み合わせは、『加工方法を決定する』と『短納期』、『見積・納期回答』と『短納期』になる",
        },
      ],
    },
    () => {
      expect(findMissingQuestionPairs([], ["短納期"], ["process-machining", "process-estimate"])).toEqual([
        { processId: "process-machining", strength: "短納期" },
        { processId: "process-estimate", strength: "短納期" },
      ]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: "固有プロセス『加工方法を決定する』と強み『短納期』の質問があるとき",
          When: [
            "強み『短納期』『小ロット』と、価値創出の固有プロセス『加工方法を決定する』で、質問が無い固有プロセスと強みの組み合わせを調べる",
          ],
          Then: "質問が無い組み合わせは、『加工方法を決定する』と『小ロット』だけになる",
        },
      ],
    },
    () => {
      const questions = [buildQuestion("process-machining", "短納期", QUESTION_SHORT_LEAD_TIME)];
      expect(findMissingQuestionPairs(questions, ["短納期", "小ロット"], ["process-machining"])).toEqual([
        { processId: "process-machining", strength: "小ロット" },
      ]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: "固有プロセス『加工方法を決定する』と強み『短納期』の質問があるとき",
          When: [
            "強み『短納期』と、価値創出の固有プロセス『加工方法を決定する』で、質問が無い固有プロセスと強みの組み合わせを調べる",
          ],
          Then: "質問が無い組み合わせは0件になる",
        },
      ],
    },
    () => {
      const questions = [
        buildQuestion("process-machining", "短納期", QUESTION_SHORT_LEAD_TIME),
        buildQuestion("process-estimate", "短納期", "見積・納期回答では、短納期のために何を工夫していますか"),
      ];
      expect(findMissingQuestionPairs(questions, ["短納期"], ["process-machining"])).toEqual([]);
    },
  );
});

describe("[本体:事業内容入力:事業部門]生成した質問の追加", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: `固有プロセス『加工方法を決定する』と強み『短納期』の質問『${QUESTION_SHORT_LEAD_TIME}』があるとき`,
          When: [
            `固有プロセス『加工方法を決定する』と強み『短納期』の質問『${QUESTION_SHORT_LEAD_TIME_REVISED}』と、固有プロセス『加工方法を決定する』と強み『小ロット』の質問『${QUESTION_SMALL_LOT}』を、固有プロセス『加工方法を決定する』の質問に足す`,
          ],
          Then: `強み『短納期』の質問は『${QUESTION_SHORT_LEAD_TIME}』のまま残る`,
        },
      ],
    },
    () => {
      const existing = [buildQuestion("process-machining", "短納期", QUESTION_SHORT_LEAD_TIME)];
      const generated = [
        buildQuestion("process-machining", "短納期", QUESTION_SHORT_LEAD_TIME_REVISED),
        buildQuestion("process-machining", "小ロット", QUESTION_SMALL_LOT),
      ];
      const merged = mergeGeneratedQuestions(existing, generated);
      expect(merged.filter((question) => question.strength === "短納期").map((question) => question.question)).toEqual([
        QUESTION_SHORT_LEAD_TIME,
      ]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [
            `固有プロセス『加工方法を決定する』と強み『短納期』の質問『${QUESTION_SHORT_LEAD_TIME_REVISED}』と、固有プロセス『加工方法を決定する』と強み『小ロット』の質問『${QUESTION_SMALL_LOT}』を、固有プロセス『加工方法を決定する』の質問に足す`,
          ],
          Then: `強み『小ロット』の質問『${QUESTION_SMALL_LOT}』が足される`,
        },
      ],
    },
    () => {
      const existing = [buildQuestion("process-machining", "短納期", QUESTION_SHORT_LEAD_TIME)];
      const generated = [
        buildQuestion("process-machining", "短納期", QUESTION_SHORT_LEAD_TIME_REVISED),
        buildQuestion("process-machining", "小ロット", QUESTION_SMALL_LOT),
      ];
      const merged = mergeGeneratedQuestions(existing, generated);
      expect(
        merged.filter((question) => question.strength === "小ロット").map((question) => question.question),
      ).toEqual([QUESTION_SMALL_LOT]);
    },
  );
});
