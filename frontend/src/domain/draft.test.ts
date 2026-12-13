import type { BusinessChoice, BusinessFormChoice, ProcessItem } from "@uchino-dx/api-contract";
import { describe, expect } from "vitest";
import { defineCase } from "../test/defineCase";
import {
  changeBusiness,
  changeIndustry,
  createEmptyTaskAnswer,
  createInitialDraft,
  type InputDraft,
  selectBusiness,
  setIssueStatus,
  setStrength,
  setStrengthAnswer,
  toggleForm,
  toggleIndirectTask,
  toggleProcess,
} from "./draft";

function buildBusiness(id: string, name: string, industryId: string, hasContractForm: boolean): BusinessChoice {
  return { id, name, industryId, businessModelId: "model", hasSalesForm: false, hasContractForm };
}

const businesses = [
  buildBusiness("biz-metal", "金属加工", "ind-manufacturing", false),
  buildBusiness("biz-house", "住宅建築", "ind-construction", true),
];

const STRENGTH_ANSWER_TEXT = "過去の案件を参考にする";
const ISSUE_DETAIL = "手作業で記録している";
const GENERATED_QUESTION = "短納期のために、元請の業務をどう進めていますか";
const GENERATED_ANSWER_EXAMPLE = "過去の案件を確認して進める";

const WITH_FORM = { selectedFormIds: ["form-prime"] };
const WITH_PROCESS = { selectedProcessIds: ["process-prime"] };
const WITH_STRENGTH = { strengths: ["短納期", "", ""] };
const WITH_INDIRECT_TASK = { selectedIndirectTaskIds: ["indirect-invoice"] };
const WITH_QUESTION = {
  questions: [
    {
      processId: "process-prime",
      strength: "短納期",
      question: GENERATED_QUESTION,
      answerExample: GENERATED_ANSWER_EXAMPLE,
    },
  ],
};
const WITH_PROCESS_ANSWER = {
  processAnswers: {
    "process-prime": { ...createEmptyTaskAnswer(), issue: { status: "yes" as const, detail: ISSUE_DETAIL } },
  },
};
const WITH_STRENGTH_ANSWER = {
  strengthAnswers: setStrengthAnswer(createInitialDraft(), "process-prime", "短納期", {
    mode: "text",
    text: STRENGTH_ANSWER_TEXT,
  }).strengthAnswers,
};

function buildDraft(entered: Partial<InputDraft>): InputDraft {
  return { ...createInitialDraft(), ...entered };
}

function buildHouseDraft(entered: Partial<InputDraft>): InputDraft {
  return buildDraft({ businessId: "biz-house", ...entered });
}

function buildConstructionHouseDraft(entered: Partial<InputDraft>): InputDraft {
  return buildDraft({ industryId: "ind-construction", businessId: "biz-house", ...entered });
}

const GIVEN_HOUSE_SELECTED = "ビジネス『住宅建築』を選んでいるとき";
const GIVEN_HOUSE_FORM_SELECTED = "ビジネス『住宅建築』と形態『元請』を選んでいるとき";
const WHEN_CHANGE_BUSINESS = "ビジネスの変更で、ビジネスを『金属加工』に変える";
const GIVEN_CONSTRUCTION_HOUSE_SELECTED =
  "ビジネス『住宅建築』が業種『建設業』に属し、ビジネス『住宅建築』を選んでいるとき";
const WHEN_CHANGE_INDUSTRY = "業種の変更で、業種を『製造業』に変える";

describe("[本体:事業内容入力:事業概要]ビジネスの変更", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        { Given: GIVEN_HOUSE_SELECTED, When: [WHEN_CHANGE_BUSINESS], Then: "選んだビジネスは『金属加工』になる" },
      ],
    },
    () => {
      expect(changeBusiness(buildHouseDraft({}), "biz-metal").draft.businessId).toBe("biz-metal");
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [{ Given: GIVEN_HOUSE_FORM_SELECTED, When: [WHEN_CHANGE_BUSINESS], Then: "選んだ形態は0件になる" }],
    },
    () => {
      expect(changeBusiness(buildHouseDraft(WITH_FORM), "biz-metal").draft.selectedFormIds).toEqual([]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネス『住宅建築』と固有プロセス『元請の業務』を選んでいるとき",
          When: [WHEN_CHANGE_BUSINESS],
          Then: "選んだ固有プロセスは0件になる",
        },
      ],
    },
    () => {
      expect(changeBusiness(buildHouseDraft(WITH_PROCESS), "biz-metal").draft.selectedProcessIds).toEqual([]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネス『住宅建築』を選び、固有プロセス『元請の業務』の強み『短納期』の質問に回答しているとき",
          When: [WHEN_CHANGE_BUSINESS],
          Then: "強みの質問への回答は0件になる",
        },
      ],
    },
    () => {
      expect(changeBusiness(buildHouseDraft(WITH_STRENGTH_ANSWER), "biz-metal").draft.strengthAnswers).toEqual({});
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネス『住宅建築』を選び、固有プロセス『元請の業務』に、困りごと『ある』を選んでいるとき",
          When: [WHEN_CHANGE_BUSINESS],
          Then: "固有プロセスの回答は0件になる",
        },
      ],
    },
    () => {
      expect(changeBusiness(buildHouseDraft(WITH_PROCESS_ANSWER), "biz-metal").draft.processAnswers).toEqual({});
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネス『住宅建築』を選び、固有プロセス『元請の業務』と強み『短納期』の質問があるとき",
          When: [WHEN_CHANGE_BUSINESS],
          Then: "生成した質問は0件になる",
        },
      ],
    },
    () => {
      expect(changeBusiness(buildHouseDraft(WITH_QUESTION), "biz-metal").draft.questions).toEqual([]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネス『住宅建築』を選び、強み『短納期』を入力しているとき",
          When: [WHEN_CHANGE_BUSINESS],
          Then: "強みは『短納期』と空欄2つのまま変わらない",
        },
      ],
    },
    () => {
      expect(changeBusiness(buildHouseDraft(WITH_STRENGTH), "biz-metal").draft.strengths).toEqual(["短納期", "", ""]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネス『住宅建築』を選び、間接業務『請求・入金確認』を選んでいるとき",
          When: [WHEN_CHANGE_BUSINESS],
          Then: "選んだ間接業務は『請求・入金確認』のまま変わらない",
        },
      ],
    },
    () => {
      expect(changeBusiness(buildHouseDraft(WITH_INDIRECT_TASK), "biz-metal").draft.selectedIndirectTaskIds).toEqual([
        "indirect-invoice",
      ]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: GIVEN_HOUSE_FORM_SELECTED,
          When: [WHEN_CHANGE_BUSINESS],
          Then: "入力内容を破棄した扱いになる",
        },
      ],
    },
    () => {
      expect(changeBusiness(buildHouseDraft(WITH_FORM), "biz-metal").hasDiscardedInput).toBe(true);
    },
  );

  const notDiscardedCases = [
    {
      given: "ビジネス『金属加工』だけを選んでいて、形態も固有プロセスも回答も入力していないとき",
      draft: () => ({ ...createInitialDraft(), businessId: "biz-metal" }),
      viewpoints: ["件数・有無"] as const,
    },
    {
      given: GIVEN_HOUSE_FORM_SELECTED,
      draft: () => buildHouseDraft(WITH_FORM),
      viewpoints: undefined,
    },
  ];

  for (const row of notDiscardedCases) {
    defineCase(
      {
        種別: "単体テスト",
        正常異常: "正常系",
        観点: row.viewpoints,
        steps: [
          {
            Given: row.given,
            When: ["ビジネスの変更で、ビジネスを『住宅建築』に変える"],
            Then: "入力内容を破棄していない扱いになる",
          },
        ],
      },
      () => {
        expect(changeBusiness(row.draft(), "biz-house").hasDiscardedInput).toBe(false);
      },
    );
  }

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: GIVEN_HOUSE_FORM_SELECTED,
          When: ["ビジネスの変更で、ビジネスを『住宅建築』に変える"],
          Then: "入力内容は変わらない",
        },
      ],
    },
    () => {
      const draft = buildHouseDraft(WITH_FORM);
      expect(changeBusiness(draft, "biz-house").draft).toEqual(draft);
    },
  );
});

describe("[本体:事業内容入力:事業概要]ビジネスの選択による業種の設定", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "業種を選んでおらず、ビジネス『金属加工』が業種『製造業』に属しているとき",
          When: ["ビジネスの選択で、ビジネス『金属加工』を選ぶ"],
          Then: "選んだ業種は『製造業』になる",
        },
      ],
    },
    () => {
      const change = selectBusiness(createInitialDraft(), "biz-metal", businesses);
      expect(change.draft.industryId).toBe("ind-manufacturing");
    },
  );
});

describe("[本体:事業内容入力:事業概要]業種の変更", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: GIVEN_CONSTRUCTION_HOUSE_SELECTED,
          When: [WHEN_CHANGE_INDUSTRY],
          Then: "選んだ業種は『製造業』になる",
        },
      ],
    },
    () => {
      expect(changeIndustry(buildConstructionHouseDraft({}), "ind-manufacturing", businesses).draft.industryId).toBe(
        "ind-manufacturing",
      );
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: GIVEN_CONSTRUCTION_HOUSE_SELECTED,
          When: [WHEN_CHANGE_INDUSTRY],
          Then: "ビジネスは選んでいない状態になる",
        },
      ],
    },
    () => {
      expect(changeIndustry(buildConstructionHouseDraft({}), "ind-manufacturing", businesses).draft.businessId).toBe(
        "",
      );
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネス『住宅建築』が業種『建設業』に属し、ビジネス『住宅建築』と形態『元請』を選んでいるとき",
          When: [WHEN_CHANGE_INDUSTRY],
          Then: "選んだ形態は0件になる",
        },
      ],
    },
    () => {
      expect(
        changeIndustry(buildConstructionHouseDraft(WITH_FORM), "ind-manufacturing", businesses).draft.selectedFormIds,
      ).toEqual([]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given:
            "ビジネス『住宅建築』が業種『建設業』に属し、ビジネス『住宅建築』と固有プロセス『元請の業務』を選んでいるとき",
          When: [WHEN_CHANGE_INDUSTRY],
          Then: "選んだ固有プロセスは0件になる",
        },
      ],
    },
    () => {
      expect(
        changeIndustry(buildConstructionHouseDraft(WITH_PROCESS), "ind-manufacturing", businesses).draft
          .selectedProcessIds,
      ).toEqual([]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネス『住宅建築』が業種『建設業』に属し、ビジネス『住宅建築』と形態『元請』を選んでいるとき",
          When: [WHEN_CHANGE_INDUSTRY],
          Then: "入力内容を破棄した扱いになる",
        },
      ],
    },
    () => {
      expect(
        changeIndustry(buildConstructionHouseDraft(WITH_FORM), "ind-manufacturing", businesses).hasDiscardedInput,
      ).toBe(true);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: GIVEN_CONSTRUCTION_HOUSE_SELECTED,
          When: ["業種の変更で、業種を『指定なし』に戻す"],
          Then: "選んだビジネスは『住宅建築』のまま変わらない",
        },
      ],
    },
    () => {
      const change = changeIndustry(buildConstructionHouseDraft({}), "", businesses);
      expect(change.draft.businessId).toBe("biz-house");
    },
  );
});

const forms: BusinessFormChoice[] = [
  { id: "form-prime", formGroup: "contract", name: "元請" },
  { id: "form-sub", formGroup: "contract", name: "下請" },
];

const processes: ProcessItem[] = [
  {
    id: "process-prime",
    stageId: "s",
    name: "元請の業務",
    diagnosisType: "value_creation",
    businessFormIds: ["form-prime"],
  },
  {
    id: "process-sub",
    stageId: "s",
    name: "下請の業務",
    diagnosisType: "value_creation",
    businessFormIds: ["form-sub"],
  },
];

const GIVEN_PRIME_FORM_SELECTED = "形態『元請』を選んでいるとき";
const GIVEN_PRIME_PROCESS_SELECTED =
  "適用形態が『元請』の固有プロセス『元請の業務』が登録されていて、形態『元請』と固有プロセス『元請の業務』を選んでいるとき";
const GIVEN_PRIME_PROCESS_ANSWERED =
  "適用形態が『元請』の固有プロセス『元請の業務』が登録されていて、形態『元請』と固有プロセス『元請の業務』を選び、固有プロセス『元請の業務』に、困りごと『ある』を選んでいるとき";
const WHEN_REMOVE_FORM = "形態の選択で、形態『元請』の選択を外す";
const WHEN_ADD_FORM = "形態の選択で、形態『下請』の選択を足す";
const formContext = { business: businesses[1], forms, processes };

describe("[本体:事業内容入力:事業部門]形態の選択の変更", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [{ Given: GIVEN_PRIME_FORM_SELECTED, When: [WHEN_REMOVE_FORM], Then: "選んだ形態は0件になる" }],
    },
    () => {
      const change = toggleForm(buildDraft(WITH_FORM), "form-prime", false, formContext);
      expect(change.draft.selectedFormIds).toEqual([]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [{ Given: GIVEN_PRIME_PROCESS_SELECTED, When: [WHEN_REMOVE_FORM], Then: "選んだ固有プロセスは0件になる" }],
    },
    () => {
      const change = toggleForm(buildDraft({ ...WITH_FORM, ...WITH_PROCESS }), "form-prime", false, formContext);
      expect(change.draft.selectedProcessIds).toEqual([]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [{ Given: GIVEN_PRIME_PROCESS_ANSWERED, When: [WHEN_REMOVE_FORM], Then: "固有プロセスの回答は0件になる" }],
    },
    () => {
      const change = toggleForm(
        buildDraft({ ...WITH_FORM, ...WITH_PROCESS, ...WITH_PROCESS_ANSWER }),
        "form-prime",
        false,
        formContext,
      );
      expect(change.draft.processAnswers).toEqual({});
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [{ Given: GIVEN_PRIME_PROCESS_SELECTED, When: [WHEN_REMOVE_FORM], Then: "入力内容を破棄した扱いになる" }],
    },
    () => {
      const change = toggleForm(buildDraft({ ...WITH_FORM, ...WITH_PROCESS }), "form-prime", false, formContext);
      expect(change.hasDiscardedInput).toBe(true);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: GIVEN_PRIME_PROCESS_SELECTED,
          When: [WHEN_ADD_FORM],
          Then: "選んだ固有プロセスは『元請の業務』のまま変わらない",
        },
      ],
    },
    () => {
      const change = toggleForm(buildDraft({ ...WITH_FORM, ...WITH_PROCESS }), "form-sub", true, formContext);
      expect(change.draft.selectedProcessIds).toEqual(["process-prime"]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: GIVEN_PRIME_PROCESS_ANSWERED,
          When: [WHEN_ADD_FORM],
          Then: "固有プロセス『元請の業務』への回答は残る",
        },
      ],
    },
    () => {
      const change = toggleForm(
        buildDraft({ ...WITH_FORM, ...WITH_PROCESS, ...WITH_PROCESS_ANSWER }),
        "form-sub",
        true,
        formContext,
      );
      expect(change.draft.processAnswers["process-prime"]?.issue).toEqual({
        status: "yes",
        detail: ISSUE_DETAIL,
      });
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: GIVEN_PRIME_PROCESS_ANSWERED,
          When: [WHEN_ADD_FORM],
          Then: "入力内容を破棄していない扱いになる",
        },
      ],
    },
    () => {
      const change = toggleForm(
        buildDraft({ ...WITH_FORM, ...WITH_PROCESS, ...WITH_PROCESS_ANSWER }),
        "form-sub",
        true,
        formContext,
      );
      expect(change.hasDiscardedInput).toBe(false);
    },
  );
});

describe("[本体:事業内容入力:事業概要]強みの入力", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "強みの3つの欄がすべて空欄のとき",
          When: ["強みの入力で、2つ目の欄に『小ロット対応』を入力する"],
          Then: "強みは、1つ目が空欄、2つ目が『小ロット対応』、3つ目が空欄になる",
        },
      ],
    },
    () => {
      expect(setStrength(createInitialDraft(), 1, "小ロット対応").strengths).toEqual(["", "小ロット対応", ""]);
    },
  );
});

describe("[本体:事業内容入力:事業部門]固有プロセスの選択", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "固有プロセス『加工方法を決定する』を選んでいるとき",
          When: [
            "固有プロセスの選択で、『加工方法を決定する』の選択を外す",
            "固有プロセスの選択で、『加工方法を決定する』を選ぶ",
          ],
          Then: "選んだ固有プロセスは『加工方法を決定する』の1件になる",
        },
      ],
    },
    () => {
      const selected = toggleProcess(
        toggleProcess(
          { ...createInitialDraft(), selectedProcessIds: ["process-machining"] },
          "process-machining",
          false,
        ),
        "process-machining",
        true,
      );
      expect(selected.selectedProcessIds).toEqual(["process-machining"]);
    },
  );
});

describe("[本体:事業内容入力:間接部門]間接業務の選択", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [
            "間接業務の選択で、間接業務『請求・入金確認』を選ぶ",
            "間接業務の選択で、間接業務『請求・入金確認』を選ぶ",
          ],
          Then: "選んだ間接業務は『請求・入金確認』の1件になる",
        },
      ],
    },
    () => {
      const once = toggleIndirectTask(createInitialDraft(), "indirect-invoice", true);
      expect(toggleIndirectTask(once, "indirect-invoice", true).selectedIndirectTaskIds).toEqual(["indirect-invoice"]);
    },
  );
});

describe("[本体:事業内容入力:事業部門]困りごとの入力", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "困りごと『ある』を選んでいるとき",
          When: ["困りごとの入力で、困りごとを『ない』に変える"],
          Then: "困りごとは『ない』になる",
        },
      ],
    },
    () => {
      const answer = { ...createEmptyTaskAnswer(), issue: { status: "yes" as const, detail: "手作業で照合している" } };
      expect(setIssueStatus(answer, "no").issue.status).toBe("no");
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "困りごと『ある』を選び、詳細『手作業で照合している』を入力しているとき",
          When: ["困りごとの入力で、困りごとを『ない』に変える"],
          Then: "困りごとの詳細は空になる",
        },
      ],
    },
    () => {
      const answer = { ...createEmptyTaskAnswer(), issue: { status: "yes" as const, detail: "手作業で照合している" } };
      expect(setIssueStatus(answer, "no").issue.detail).toBe("");
    },
  );
});
