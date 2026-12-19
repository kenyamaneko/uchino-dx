import { describe, expect } from "vitest";
import { createSystemization } from "../test/answerFixtures";
import { defineCase } from "../test/defineCase";
import { createTestId } from "../test/testId";
import { isAllUnknown, verifyCorenessScores } from "./coreness";
import { AiOutputInvalidError } from "./errors";

const PROCESS_A = createTestId(1);
const PROCESS_B = createTestId(2);
const PROCESS_C = createTestId(3);

const verifyOneProcess = (scores: string) =>
  `採点をリクエストした固有プロセス 1 件と、AI の採点結果『${scores}』を指定して、バリデーションする`;
const verifyTwoProcesses = (scores: string) =>
  `採点をリクエストした固有プロセス 2 件と、AI の採点結果『${scores}』を指定して、バリデーションする`;
const SCORE_OUT_OF_RANGE = "AI の採点が 0 点から 3 点の整数ではないことを示すエラーになる";
const SCORE_OUT_OF_RANGE_MESSAGE = "コア度が0から3の整数ではない";

function createAnswer(kind: "text" | "unknown") {
  return {
    strength: "対応が早い",
    question: "質問",
    answer: kind === "text" ? ({ kind, text: "毎朝確認する" } as const) : ({ kind } as const),
  };
}

describe("[本体:IT導入提案:診断の実行]コア度の採点のリクエストの要否の判定", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          When: [
            "回答 2 件がどちらも「わからない・特になし」の固有プロセスを指定して、採点を AI にリクエストする必要があるかを判定する",
          ],
          Then: "AI に採点をリクエストしないと判定される",
        },
      ],
    },
    () => {
      const answered = {
        processId: PROCESS_A,
        answers: [createAnswer("unknown"), createAnswer("unknown")],
        systemization: createSystemization(),
      };

      expect(isAllUnknown(answered)).toBe(true);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          When: ["回答 0 件の固有プロセスを指定して、採点を AI にリクエストする必要があるかを判定する"],
          Then: "AI に採点をリクエストしないと判定される",
        },
      ],
    },
    () => {
      const unanswered = { processId: PROCESS_C, answers: [], systemization: createSystemization() };

      expect(isAllUnknown(unanswered)).toBe(true);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          When: [
            "回答 2 件のうち、1 件が「わからない・特になし」、1 件が自由記述『毎朝確認する』の固有プロセスを指定して、採点を AI にリクエストする必要があるかを判定する",
          ],
          Then: "AI に採点をリクエストすると判定される",
        },
      ],
    },
    () => {
      const answered = {
        processId: PROCESS_B,
        answers: [createAnswer("unknown"), createAnswer("text")],
        systemization: createSystemization(),
      };

      expect(isAllUnknown(answered)).toBe(false);
    },
  );
});

describe("[本体:IT導入提案:診断の実行]コア度の採点結果のバリデーション", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          When: [verifyOneProcess("0 点")],
          Then: "固有プロセスの採点結果は 0 点になる",
        },
      ],
    },
    () => {
      expect(verifyCorenessScores([PROCESS_A], [{ processId: PROCESS_A, coreness: 0 }])).toEqual([
        { processId: PROCESS_A, coreness: 0 },
      ]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          When: [verifyOneProcess("3 点")],
          Then: "固有プロセスの採点結果は 3 点になる",
        },
      ],
    },
    () => {
      expect(verifyCorenessScores([PROCESS_A], [{ processId: PROCESS_A, coreness: 3 }])).toEqual([
        { processId: PROCESS_A, coreness: 3 },
      ]);
    },
  );

  const invalidScoreCases = [
    {
      when: verifyTwoProcesses("4 点と 2 点"),
      viewpoints: ["境界値"],
      expected: SCORE_OUT_OF_RANGE,
      message: SCORE_OUT_OF_RANGE_MESSAGE,
      scores: [
        { processId: PROCESS_A, coreness: 4 },
        { processId: PROCESS_B, coreness: 2 },
      ],
    },
    {
      when: verifyTwoProcesses("-1 点と 2 点"),
      viewpoints: ["境界値"],
      expected: SCORE_OUT_OF_RANGE,
      message: SCORE_OUT_OF_RANGE_MESSAGE,
      scores: [
        { processId: PROCESS_A, coreness: -1 },
        { processId: PROCESS_B, coreness: 2 },
      ],
    },
    {
      when: verifyTwoProcesses("1.5 点と 2 点"),
      viewpoints: ["エッジケース"],
      expected: SCORE_OUT_OF_RANGE,
      message: SCORE_OUT_OF_RANGE_MESSAGE,
      scores: [
        { processId: PROCESS_A, coreness: 1.5 },
        { processId: PROCESS_B, coreness: 2 },
      ],
    },
    {
      when: verifyTwoProcesses("固有プロセス 1 件の 2 点だけ"),
      viewpoints: ["件数・有無"],
      expected: "AI の採点に、リクエストした固有プロセスが無いことを示すエラーになる",
      message: "採点結果に、採点をリクエストしたプロセスIDが無い",
      scores: [{ processId: PROCESS_A, coreness: 2 }],
    },
    {
      when: verifyTwoProcesses("2 点と 2 点に、リクエストしていない固有プロセスの 2 点を加えたもの"),
      viewpoints: [],
      expected: "AI の採点に、リクエストしていない固有プロセスが含まれていることを示すエラーになる",
      message: "採点結果に、採点をリクエストしていないプロセスIDがある",
      scores: [
        { processId: PROCESS_A, coreness: 2 },
        { processId: PROCESS_B, coreness: 2 },
        { processId: PROCESS_C, coreness: 2 },
      ],
    },
    {
      when: verifyTwoProcesses("2 点と 2 点に、同じ固有プロセスの 3 点を重ねたもの"),
      viewpoints: [],
      expected: "AI の採点に、同じ固有プロセスが重複していることを示すエラーになる",
      message: "採点結果に、同じプロセスIDが重複している",
      scores: [
        { processId: PROCESS_A, coreness: 2 },
        { processId: PROCESS_B, coreness: 2 },
        { processId: PROCESS_A, coreness: 3 },
      ],
    },
  ] as const;

  for (const row of invalidScoreCases) {
    defineCase(
      {
        種別: "単体テスト",
        正常異常: "異常系",
        観点: row.viewpoints,
        steps: [{ When: [row.when], Then: row.expected }],
      },
      () => {
        const verifyScores = () => verifyCorenessScores([PROCESS_A, PROCESS_B], row.scores);

        expect(verifyScores).toThrow(AiOutputInvalidError);
        expect(verifyScores).toThrow(row.message);
      },
    );
  }
});
