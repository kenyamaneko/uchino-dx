import type { ProcessItem } from "@uchino-dx/api-contract";
import { describe, expect } from "vitest";
import { defineCase } from "../test/defineCase";
import { createEmptyTaskAnswer, createInitialDraft, type InputDraft, setIssueStatus, setStrengthAnswer } from "./draft";
import { areAllProcessesAnswered, isProcessAnswered } from "./progress";

const valueCreation: ProcessItem = {
  id: "process-value",
  stageId: "s",
  name: "加工方法を決定する",
  diagnosisType: "value_creation",
  businessFormIds: [],
};
const laborSaving: ProcessItem = {
  id: "process-labor",
  stageId: "s",
  name: "加工実績を記録する",
  diagnosisType: "labor_saving",
  businessFormIds: [],
};

function buildDraft(overrides: Partial<InputDraft>): InputDraft {
  return {
    ...createInitialDraft(),
    strengths: ["短納期", "小ロット対応", ""],
    questions: [
      { processId: "process-value", strength: "短納期", question: "質問1", answerExample: "例" },
      { processId: "process-value", strength: "小ロット対応", question: "質問2", answerExample: "例" },
    ],
    ...overrides,
  };
}

const smallLotQuestion = {
  processId: "process-value",
  strength: "小ロット対応",
  question: "質問2",
  answerExample: "例",
};

const GIVEN_VALUE_BASE =
  "強み『短納期』『小ロット対応』を入力していて、価値創出の固有プロセス『加工方法を決定する』に強みごとの質問が2つあり";
const WHEN_CHECK_VALUE = "固有プロセス『加工方法を決定する』の回答が完了しているか調べる";
const WHEN_CHECK_LABOR = "固有プロセス『加工実績を記録する』の回答が完了しているか調べる";

describe("[本体:事業内容入力:事業部門]固有プロセスの回答の完了", () => {
  const notAnsweredCases = [
    {
      outcome: "正常系",
      viewpoints: undefined,
      given: `${GIVEN_VALUE_BASE}、強み『短納期』の質問にだけ、自由記述『過去の案件を参考にする』で回答しているとき`,
      when: WHEN_CHECK_VALUE,
      process: valueCreation,
      draft: () =>
        setStrengthAnswer(buildDraft({}), "process-value", "短納期", {
          mode: "text",
          text: "過去の案件を参考にする",
        }),
    },
    {
      outcome: "異常系",
      viewpoints: ["エッジケース"] as const,
      given: `${GIVEN_VALUE_BASE}、強み『短納期』の質問に、空白だけの自由記述で、強み『小ロット対応』の質問に、『わからない・特になし』で回答しているとき`,
      when: WHEN_CHECK_VALUE,
      process: valueCreation,
      draft: () =>
        setStrengthAnswer(
          setStrengthAnswer(buildDraft({}), "process-value", "短納期", { mode: "text", text: "   " }),
          "process-value",
          "小ロット対応",
          { mode: "unknown", text: "" },
        ),
    },
    {
      outcome: "正常系",
      viewpoints: undefined,
      given: "省力化の固有プロセス『加工実績を記録する』に、困りごとの有無を選んでいないとき",
      when: WHEN_CHECK_LABOR,
      process: laborSaving,
      draft: () => buildDraft({}),
    },
    {
      outcome: "異常系",
      viewpoints: ["件数・有無"] as const,
      given:
        "強み『短納期』『小ロット対応』を入力していて、価値創出の固有プロセス『加工方法を決定する』に、強み『短納期』の質問が無く、強み『小ロット対応』の質問だけが有り、まだ回答していないとき",
      when: WHEN_CHECK_VALUE,
      process: valueCreation,
      draft: () => buildDraft({ questions: [smallLotQuestion] }),
    },
  ] as const;

  for (const row of notAnsweredCases) {
    defineCase(
      {
        種別: "単体テスト",
        正常異常: row.outcome,
        観点: row.viewpoints,
        steps: [{ Given: row.given, When: [row.when], Then: "回答は完了していない" }],
      },
      () => {
        expect(isProcessAnswered(row.draft(), row.process)).toBe(false);
      },
    );
  }

  const answeredCases = [
    {
      outcome: "正常系",
      viewpoints: undefined,
      given: `${GIVEN_VALUE_BASE}、強み『短納期』の質問に、自由記述『過去の案件を参考にする』で、強み『小ロット対応』の質問に、『わからない・特になし』で回答しているとき`,
      when: WHEN_CHECK_VALUE,
      process: valueCreation,
      draft: () =>
        setStrengthAnswer(
          setStrengthAnswer(buildDraft({}), "process-value", "短納期", {
            mode: "text",
            text: "過去の案件を参考にする",
          }),
          "process-value",
          "小ロット対応",
          { mode: "unknown", text: "" },
        ),
    },
    {
      outcome: "正常系",
      viewpoints: undefined,
      given: "省力化の固有プロセス『加工実績を記録する』に、困りごと『ない』を選んでいるとき",
      when: WHEN_CHECK_LABOR,
      process: laborSaving,
      draft: () => buildDraft({ processAnswers: { "process-labor": setIssueStatus(createEmptyTaskAnswer(), "no") } }),
    },
    {
      outcome: "異常系",
      viewpoints: ["件数・有無"] as const,
      given: "強み『短納期』を入力していて、価値創出の固有プロセス『加工方法を決定する』に質問が無いとき",
      when: WHEN_CHECK_VALUE,
      process: valueCreation,
      draft: () => buildDraft({ strengths: ["短納期", "", ""], questions: [] }),
    },
    {
      outcome: "異常系",
      viewpoints: ["件数・有無"] as const,
      given:
        "強み『短納期』『小ロット対応』を入力していて、価値創出の固有プロセス『加工方法を決定する』に、強み『短納期』の質問が無く、強み『小ロット対応』の質問だけが有り、その質問に『わからない・特になし』で回答しているとき",
      when: WHEN_CHECK_VALUE,
      process: valueCreation,
      draft: () =>
        setStrengthAnswer(buildDraft({ questions: [smallLotQuestion] }), "process-value", "小ロット対応", {
          mode: "unknown",
          text: "",
        }),
    },
  ] as const;

  for (const row of answeredCases) {
    defineCase(
      {
        種別: "単体テスト",
        正常異常: row.outcome,
        観点: row.viewpoints,
        steps: [{ Given: row.given, When: [row.when], Then: "回答は完了している" }],
      },
      () => {
        expect(isProcessAnswered(row.draft(), row.process)).toBe(true);
      },
    );
  }

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          When: ["選んだ固有プロセス0件で、すべての固有プロセスの回答が完了しているか調べる"],
          Then: "すべての回答は完了している",
        },
      ],
    },
    () => {
      expect(areAllProcessesAnswered(buildDraft({}), [])).toBe(true);
    },
  );
});
