import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import {
  API_PATHS,
  type ApiErrorCode,
  buildDiagnosisInputPath,
  type GenerateQuestionsRequest,
  type GenerateQuestionsResponse,
} from "@uchino-dx/api-contract";
import { HttpResponse, http } from "msw";
import { describe, expect, vi } from "vitest";
import { createDeferred } from "../../test/deferred";
import { defineCase } from "../../test/defineCase";
import { houseDiagnosisInputFixture, METAL_BUSINESS_ID, metalDiagnosisInputFixture } from "../../test/fixtures";
import {
  answerCurrentLaborSavingAsNoIssue,
  checkOption,
  clickNext,
  completeMetalDivision,
  completeMetalOverview,
  enterStrength,
  selectBusiness,
  startDiagnosis,
} from "../../test/inputOperations";
import { createErrorResponse, receivedBodies, server } from "../../test/mockServer";
import { renderApp } from "../../test/renderApp";

const AI_UNAVAILABLE_MESSAGE =
  "AIによる処理に失敗しました。入力内容は残っています。時間をおいて、もう一度お試しください";
const GLOBAL_LIMIT_MESSAGE = "本日の診断の受付は上限に達しました。明日以降にお試しください";
const CLIENT_LIMIT_MESSAGE = "この環境からの本日の利用回数が上限に達しました。明日以降にお試しください";
const LOAD_FAILED_MESSAGE = "事業部門の業務の候補を読み込めませんでした";
const AI_UNAVAILABLE_PATTERN = /AIによる処理に失敗しました/;
const GLOBAL_LIMIT_PATTERN = /診断の受付は上限に達しました/;
const CLIENT_LIMIT_PATTERN = /利用回数が上限に達しました/;
const LOAD_FAILED_PATTERN = /業務の候補を読み込めませんでした/;

const START = "ホーム画面で、『診断を始める』を押す";
const METAL_TASKS =
  "『加工方法を決定する』『工数を見積もり、納期を回答する』『設備・作業を割り当てる』『加工・検査実績を記録する』";
const METAL_OVERVIEW_INPUTS = [
  "事業概要で、ビジネス『金属加工 — 製造業』を選ぶ",
  "事業概要で、強みの1つ目に『短納期』を入力する",
  `事業概要で、事業部門の業務${METAL_TASKS}を選ぶ`,
] as const;
const OVERVIEW_NEXT = "事業概要で、『次へ →』を押す";
const OPEN_RECORD_TASK = "事業部門で、省力化の業務『加工・検査実績を記録する』を開く";
const METAL_DIVISION_ANSWERS = [
  "事業部門で、価値創出の業務『加工方法を決定する』『工数を見積もり、納期を回答する』『設備・作業を割り当てる』の回答の選択に『わからない・特になし』を選ぶ",
  "事業部門で、省力化の業務『加工・検査実績を記録する』の困りごとに『ない』を選ぶ",
  "事業部門で、『次へ →』を押す",
] as const;
const SELECT_INVOICE = "間接部門で、間接業務『請求・入金確認』を選ぶ";
const INVOICE_NO_ISSUE = "間接部門で、間接業務『請求・入金確認』の困りごとに『ない』を選ぶ";
const SUBMIT = "間接部門で、『診断する』を押す";
const VALUE_CREATION_TASKS = "『加工方法を決定する』『工数を見積もり、納期を回答する』『設備・作業を割り当てる』";
const THEN_QUESTIONS_SENT_ONCE = `質問の生成に送られたものは、ビジネス『金属加工』、強み『短納期』、価値創出の業務${VALUE_CREATION_TASKS}の1件だけになる`;
const THEN_DIAGNOSIS_SENT_ONCE = `診断の送信に送られたものは、ビジネス『金属加工』、強み『短納期』、価値創出の業務${VALUE_CREATION_TASKS}、省力化の業務『加工・検査実績を記録する』の1件だけになる`;
const SUBMIT_OPERATIONS = [START, ...METAL_OVERVIEW_INPUTS, OVERVIEW_NEXT, ...METAL_DIVISION_ANSWERS, SUBMIT] as const;

async function openOverview() {
  const { user } = renderApp();
  await startDiagnosis(user);
  await screen.findByRole("combobox", { name: "ビジネスの候補" });
  return user;
}

async function openDivision() {
  const user = await openOverview();
  await completeMetalOverview(user);
  await clickNext(user);
  return user;
}

async function openIndirect() {
  const user = await openDivision();
  await completeMetalDivision(user);
  await screen.findByRole("checkbox", { name: "請求・入金確認" });
  return user;
}

const AI_OUTPUT_INVALID_MESSAGE = "AIの回答を確認できませんでした。入力内容は残っています。もう一度お試しください";
const AI_OUTPUT_INVALID_PATTERN = /AIの回答を確認できませんでした/;
const NO_QUESTION_NOTICE_PATTERN = /質問を表示できませんでした/;
const METHOD_TASK_NAME = "加工方法を決定する";
const METHOD_PROCESS_ID = "test-process-method";
const ESTIMATE_TASK_NAME = "工数を見積もり、納期を回答する";
const SCHEDULE_TASK_NAME = "設備・作業を割り当てる";

type QuestionPair = { readonly processId: string; readonly strength: string };

const processNameById: ReadonlyMap<string, string> = new Map(
  [...metalDiagnosisInputFixture.processes, ...houseDiagnosisInputFixture.processes].map((process) => [
    process.id,
    process.name,
  ]),
);

/** 指定した固有プロセスと強みの組のうち、除く組以外の質問を返す。 */
function buildQuestionsExcluding(
  request: GenerateQuestionsRequest,
  excludedPairs: readonly QuestionPair[],
): GenerateQuestionsResponse {
  const questions = request.processIds.flatMap((processId) =>
    request.strengths
      .filter((strength) => !excludedPairs.some((pair) => pair.processId === processId && pair.strength === strength))
      .map((strength) => ({
        processId,
        strength,
        question: `${processNameById.get(processId)}のプロセスで、${strength}に関わる工夫を教えてください。`,
        answerExample: `${processNameById.get(processId)}で、過去の案件を参考にしている`,
      })),
  );
  return { questions };
}

/** 質問の生成に、指定した組の質問だけを除いて、ほかの組の質問を返す。 */
function respondToQuestionsWithout(excludedPairs: readonly QuestionPair[]): void {
  server.use(
    http.post(API_PATHS.questions, async ({ request }) => {
      const body = (await request.json()) as GenerateQuestionsRequest;
      receivedBodies.questions.push(body);
      return HttpResponse.json(buildQuestionsExcluding(body, excludedPairs));
    }),
  );
}

/** 質問の生成の応答を、テストが指定した時点まで待たせてから、すべての組の質問を返す。 */
function respondToQuestionsAfter(release: Promise<void>): void {
  server.use(
    http.post(API_PATHS.questions, async ({ request }) => {
      const body = (await request.json()) as GenerateQuestionsRequest;
      receivedBodies.questions.push(body);
      await release;
      return HttpResponse.json(buildQuestionsExcluding(body, []));
    }),
  );
}

/** 質問の生成を、質問が 1 問も作れなかったときのエラーにする。 */
function failToGenerateAnyQuestion(): void {
  server.use(
    http.post(API_PATHS.questions, () => createErrorResponse("ai_output_invalid", AI_OUTPUT_INVALID_MESSAGE, 502)),
  );
}

/** 事業部門で、業務を開く。回答の状態は問わない。 */
async function openTask(user: UserEvent, taskName: string): Promise<void> {
  await user.click(await screen.findByRole("button", { name: (name) => name.startsWith(`${taskName}、`) }));
}

/** 事業部門で、価値創出の業務を開き、すべての質問の回答の選択に『わからない・特になし』を選ぶ。 */
async function answerQuestionsAsUnknown(user: UserEvent, taskName: string, questionCount: number): Promise<void> {
  await user.click(await screen.findByRole("button", { name: `${taskName}、未回答` }));
  const selects = await screen.findAllByRole("combobox", { name: "回答の選択" });
  expect(selects).toHaveLength(questionCount);
  for (const select of selects) {
    await user.selectOptions(select, "わからない・特になし");
  }
}

/** 住宅建築を選び、強み『短納期』を入力し、受注形態『元請』と事業部門の業務『元請として請負契約を結ぶ』を選ぶ。 */
async function completeHouseOverview(user: UserEvent): Promise<void> {
  await selectBusiness(user, "住宅建築 — 建設業");
  await enterStrength(user, "1つ目（必須）", "短納期");
  await checkOption(user, "元請");
  await checkOption(user, "元請として請負契約を結ぶ");
}

/** 強み『短納期』『小ロット対応』を入力し、『加工方法を決定する』の『短納期』の質問だけが無い状態で、事業部門を開く。 */
async function openDivisionWithoutMethodShortDeliveryQuestion(): Promise<UserEvent> {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  respondToQuestionsWithout([{ processId: METHOD_PROCESS_ID, strength: "短納期" }]);
  const user = await openOverview();
  await selectBusiness(user, "金属加工 — 製造業");
  await enterStrength(user, "1つ目（必須）", "短納期");
  await enterStrength(user, "2つ目", "小ロット対応");
  for (const taskName of [METHOD_TASK_NAME, ESTIMATE_TASK_NAME, SCHEDULE_TASK_NAME, "加工・検査実績を記録する"]) {
    await checkOption(user, taskName);
  }
  await clickNext(user);
  await screen.findByRole("heading", { name: "事業部門" });
  return user;
}

/** 強み『短納期』だけを入力し、『加工方法を決定する』の質問が無い状態で、ほかの業務に回答して『加工方法を決定する』を開く。 */
async function openMethodTaskWithoutQuestion(): Promise<UserEvent> {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  respondToQuestionsWithout([{ processId: METHOD_PROCESS_ID, strength: "短納期" }]);
  const user = await openDivision();
  await screen.findByRole("heading", { name: "事業部門" });
  await answerQuestionsAsUnknown(user, ESTIMATE_TASK_NAME, 1);
  await answerQuestionsAsUnknown(user, SCHEDULE_TASK_NAME, 1);
  await user.click(await screen.findByRole("button", { name: "加工・検査実績を記録する、未回答" }));
  await answerCurrentLaborSavingAsNoIssue(user);
  await openTask(user, METHOD_TASK_NAME);
  return user;
}

/** 強み『短納期』『小ロット対応』を入力し、『加工方法を決定する』の『短納期』の質問だけが無い状態で、ほかの業務に回答して『加工方法を決定する』を開く。 */
async function openMethodTaskWithoutShortDeliveryQuestionOfTwoStrengths(): Promise<UserEvent> {
  const user = await openDivisionWithoutMethodShortDeliveryQuestion();
  await answerQuestionsAsUnknown(user, ESTIMATE_TASK_NAME, 2);
  await answerQuestionsAsUnknown(user, SCHEDULE_TASK_NAME, 2);
  await user.click(await screen.findByRole("button", { name: "加工・検査実績を記録する、未回答" }));
  await answerCurrentLaborSavingAsNoIssue(user);
  await openTask(user, METHOD_TASK_NAME);
  return user;
}

const OPEN_OVERVIEW = [START] as const;
const OPEN_DIVISION = [START, ...METAL_OVERVIEW_INPUTS, OVERVIEW_NEXT] as const;
const OPEN_INDIRECT = [START, ...METAL_OVERVIEW_INPUTS, OVERVIEW_NEXT, ...METAL_DIVISION_ANSWERS] as const;
const STEP_NAMES = ["事業概要", "事業部門", "間接部門"] as const;
const SYSTEMIZATION_ELEMENTS = [
  { kind: "スライダー", role: "slider", name: "紙・口頭とExcel・スプレッドシートの境界" },
  { kind: "スライダー", role: "slider", name: "Excel・スプレッドシートとシステムの境界" },
  { kind: "数値入力欄", role: "spinbutton", name: "紙・口頭" },
  { kind: "数値入力欄", role: "spinbutton", name: "Excel・スプレッドシート" },
  { kind: "数値入力欄", role: "spinbutton", name: "システム" },
  { kind: "チェックボックス", role: "checkbox", name: "システムのデータを分析している" },
  { kind: "チェックボックス", role: "checkbox", name: "関連業務とシステムでデータを連携している" },
] as const;
const TASK_ANSWER_ELEMENTS = [
  { kind: "グループ", role: "group", name: "この業務で困っていることはありますか？" },
  { kind: "ラジオボタン", role: "radio", name: "ある" },
  { kind: "ラジオボタン", role: "radio", name: "ない" },
  { kind: "数値入力欄", role: "spinbutton", name: "専任の担当者（人）" },
  { kind: "数値入力欄", role: "spinbutton", name: "兼任の担当者（人）" },
  { kind: "数値入力欄", role: "spinbutton", name: "兼任者がこの業務に使う割合（%）" },
] as const;

describe("[本体:画面構成:要素の配置]入力画面の事業概要の要素", () => {
  const overviewElements = [
    { kind: "見出し", role: "heading", name: "診断の入力" },
    { kind: "見出し", role: "heading", name: "事業概要" },
    { kind: "リスト", role: "list", name: "入力の進み具合" },
    { kind: "選択欄", role: "combobox", name: "業種" },
    { kind: "検索欄", role: "searchbox", name: "ビジネス" },
    { kind: "選択欄", role: "combobox", name: "ビジネスの候補" },
    { kind: "グループ", role: "group", name: "お客様が自社を選ぶ理由は何だと思いますか？" },
    { kind: "入力欄", role: "textbox", name: "1つ目（必須）" },
    { kind: "入力欄", role: "textbox", name: "2つ目" },
    { kind: "入力欄", role: "textbox", name: "3つ目" },
    { kind: "ボタン", role: "button", name: "← 戻る" },
    { kind: "ボタン", role: "button", name: "次へ →" },
  ] as const;
  for (const element of overviewElements) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: "正常系",
        steps: [{ When: OPEN_OVERVIEW, Then: `入力画面の事業概要に、${element.kind}『${element.name}』が表示される` }],
      },
      async () => {
        await openOverview();
        expect(screen.getByRole(element.role, { name: element.name })).toBeTruthy();
      },
    );
  }

  for (const name of STEP_NAMES) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: "正常系",
        steps: [{ When: OPEN_OVERVIEW, Then: `入力画面の入力の進み具合に、ステップ『${name}』が表示される` }],
      },
      async () => {
        await openOverview();
        const progress = screen.getByRole("list", { name: "入力の進み具合" });
        expect(
          within(progress)
            .getAllByRole("listitem")
            .some((item) => item.textContent?.includes(name)),
        ).toBe(true);
      },
    );
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [START, "事業概要で、ビジネス『製パン・菓子製造 — 製造業』を選ぶ"],
          Then: "入力画面の事業概要に、グループ『貴社が行っている販売形態（1つ以上選択）』が表示される",
        },
      ],
    },
    async () => {
      const user = await openOverview();
      await selectBusiness(user, "製パン・菓子製造 — 製造業");
      expect(screen.getByRole("group", { name: "貴社が行っている販売形態（1つ以上選択）" })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [START, METAL_OVERVIEW_INPUTS[0]],
          Then: "入力画面の事業概要に、グループ『貴社で行っている事業部門の業務』が表示される",
        },
      ],
    },
    async () => {
      const user = await openOverview();
      await selectBusiness(user, "金属加工 — 製造業");
      expect(await screen.findByRole("group", { name: "貴社で行っている事業部門の業務" })).toBeTruthy();
    },
  );
});

describe("[本体:画面構成:要素の配置]入力画面の事業部門の要素", () => {
  const divisionElements = [
    { kind: "見出し", role: "heading", name: "事業部門" },
    { kind: "ボタン", role: "button", name: "加工方法を決定する、未回答" },
    { kind: "ボタン", role: "button", name: "工数を見積もり、納期を回答する、未回答" },
    { kind: "ボタン", role: "button", name: "設備・作業を割り当てる、未回答" },
    { kind: "ボタン", role: "button", name: "加工・検査実績を記録する、未回答" },
    { kind: "見出し", role: "heading", name: "加工方法を決定する" },
    { kind: "グループ", role: "group", name: "加工方法を決定するのプロセスで、短納期に関わる工夫を教えてください。" },
    { kind: "選択欄", role: "combobox", name: "回答の選択" },
    { kind: "入力欄", role: "textbox", name: "具体的な工夫" },
    { kind: "領域", role: "region", name: "加工方法を決定するのシステム化状況" },
    { kind: "ボタン", role: "button", name: "← 前の業務へ" },
    { kind: "ボタン", role: "button", name: "次の業務へ →" },
    { kind: "ボタン", role: "button", name: "次へ →" },
  ] as const;
  for (const element of divisionElements) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: "正常系",
        steps: [{ When: OPEN_DIVISION, Then: `入力画面の事業部門に、${element.kind}『${element.name}』が表示される` }],
      },
      async () => {
        await openDivision();
        expect(await screen.findByRole(element.role, { name: element.name })).toBeTruthy();
      },
    );
  }

  for (const element of SYSTEMIZATION_ELEMENTS) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: "正常系",
        steps: [
          {
            When: OPEN_DIVISION,
            Then: `入力画面の事業部門の価値創出の業務『加工方法を決定する』のシステム化状況に、${element.kind}『${element.name}』が表示される`,
          },
        ],
      },
      async () => {
        await openDivision();
        const card = await screen.findByRole("region", { name: "加工方法を決定するのシステム化状況" });
        expect(within(card).getByRole(element.role, { name: element.name })).toBeTruthy();
      },
    );
  }

  for (const element of [...TASK_ANSWER_ELEMENTS, ...SYSTEMIZATION_ELEMENTS]) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: "正常系",
        steps: [
          {
            When: [...OPEN_DIVISION, OPEN_RECORD_TASK],
            Then: `入力画面の事業部門の省力化の業務『加工・検査実績を記録する』に、${element.kind}『${element.name}』が表示される`,
          },
        ],
      },
      async () => {
        const user = await openDivision();
        await user.click(await screen.findByRole("button", { name: "加工・検査実績を記録する、未回答" }));
        expect(await screen.findByRole(element.role, { name: element.name })).toBeTruthy();
      },
    );
  }
});

describe("[本体:画面構成:要素の配置]入力画面の間接部門の要素", () => {
  const indirectElements = [
    { kind: "見出し", role: "heading", name: "間接部門" },
    { kind: "チェックボックス", role: "checkbox", name: "請求・入金確認" },
    { kind: "ボタン", role: "button", name: "診断する" },
  ] as const;
  for (const element of indirectElements) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: "正常系",
        steps: [{ When: OPEN_INDIRECT, Then: `入力画面の間接部門に、${element.kind}『${element.name}』が表示される` }],
      },
      async () => {
        await openIndirect();
        expect(await screen.findByRole(element.role, { name: element.name })).toBeTruthy();
      },
    );
  }

  for (const element of [...TASK_ANSWER_ELEMENTS, ...SYSTEMIZATION_ELEMENTS]) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: "正常系",
        steps: [
          {
            When: [...OPEN_INDIRECT, SELECT_INVOICE],
            Then: `入力画面の間接部門の間接業務『請求・入金確認』の回答に、${element.kind}『${element.name}』が表示される`,
          },
        ],
      },
      async () => {
        const user = await openIndirect();
        await user.click(screen.getByRole("checkbox", { name: "請求・入金確認" }));
        const card = await screen.findByRole("region", { name: "請求・入金確認の回答" });
        expect(within(card).getByRole(element.role, { name: element.name })).toBeTruthy();
      },
    );
  }
});

describe("[本体:事業内容入力:事業概要]ビジネスの選択", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [START, "事業概要のビジネスの検索欄に『パン』を入力する"],
          Then: "事業概要のビジネスの候補は、『ビジネスを選択』と『製パン・菓子製造 — 製造業』だけになる",
        },
      ],
    },
    async () => {
      const user = await openOverview();
      await user.type(await screen.findByRole("searchbox", { name: "ビジネス" }), "パン");
      const options = within(screen.getByRole("combobox", { name: "ビジネスの候補" })).getAllByRole("option");
      expect(options.map((option) => option.textContent)).toEqual(["ビジネスを選択", "製パン・菓子製造 — 製造業"]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "業種が『指定なし（全業種）』のとき",
          When: [START, "事業概要で、ビジネス『住宅建築 — 建設業』を選ぶ"],
          Then: "事業概要の業種は『建設業』になる",
        },
      ],
    },
    async () => {
      const user = await openOverview();
      await selectBusiness(user, "住宅建築 — 建設業");
      expect(screen.getByRole<HTMLSelectElement>("combobox", { name: "業種" }).selectedOptions[0]?.textContent).toBe(
        "建設業",
      );
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["回復確認"],
      steps: [
        {
          Given: "ビジネスを選んでいないとき",
          When: [START, OVERVIEW_NEXT],
          Then: "事業概要に『ビジネスを選択してください。』と表示される",
        },
        {
          When: [
            "事業概要で、ビジネス『金属加工 — 製造業』を選ぶ",
            "事業概要で、強みの1つ目に『短納期』を入力する",
            OVERVIEW_NEXT,
          ],
          Then: "診断の入力画面の事業部門が表示される",
        },
      ],
    },
    async () => {
      const user = await openOverview();
      await clickNext(user);
      expect(screen.getByText(/ビジネスを選択してください/)).toBeTruthy();
      await selectBusiness(user, "金属加工 — 製造業");
      await enterStrength(user, "1つ目（必須）", "短納期");
      await clickNext(user);
      expect(await screen.findByRole("heading", { name: "事業部門" })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      steps: [
        {
          Given: "ビジネスを選んでいないとき",
          When: [START, OVERVIEW_NEXT],
          Then: "事業概要が表示されたままになる",
        },
      ],
    },
    async () => {
      const user = await openOverview();
      await clickNext(user);
      expect(screen.getByRole("heading", { name: "事業概要" })).toBeTruthy();
    },
  );
});

describe("[本体:事業内容入力:事業概要]強みの入力", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["回復確認"],
      steps: [
        {
          Given: "強みを1つも入力していないとき",
          When: [START, "事業概要で、ビジネス『金属加工 — 製造業』を選ぶ", OVERVIEW_NEXT],
          Then: "事業概要に『お客様が自社を選ぶ理由を具体的に入力してください』と表示される",
        },
        {
          When: ["事業概要で、強みの1つ目に『短納期』を入力する", OVERVIEW_NEXT],
          Then: "診断の入力画面の事業部門が表示される",
        },
      ],
    },
    async () => {
      const user = await openOverview();
      await selectBusiness(user, "金属加工 — 製造業");
      await clickNext(user);
      expect(screen.getByText(/自社を選ぶ理由を具体的に/)).toBeTruthy();
      await enterStrength(user, "1つ目（必須）", "短納期");
      await clickNext(user);
      expect(await screen.findByRole("heading", { name: "事業部門" })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      steps: [
        {
          Given: "強みを1つも入力していないとき",
          When: [START, "事業概要で、ビジネス『金属加工 — 製造業』を選ぶ", OVERVIEW_NEXT],
          Then: "事業概要が表示されたままになる",
        },
      ],
    },
    async () => {
      const user = await openOverview();
      await selectBusiness(user, "金属加工 — 製造業");
      await clickNext(user);
      expect(screen.getByRole("heading", { name: "事業概要" })).toBeTruthy();
    },
  );
});

describe("[本体:事業内容入力:事業概要]形態の選択", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["回復確認"],
      steps: [
        {
          Given: "受注形態を1つも選んでいないとき",
          When: [
            START,
            "事業概要で、ビジネス『住宅建築 — 建設業』を選ぶ",
            "事業概要で、強みの1つ目に『短納期』を入力する",
            OVERVIEW_NEXT,
          ],
          Then: "事業概要に『受注形態を1つ以上選択してください。』と表示される",
        },
        {
          When: ["事業概要で、受注形態『元請』を選ぶ", OVERVIEW_NEXT],
          Then: "診断の入力画面の事業部門が表示される",
        },
      ],
    },
    async () => {
      const user = await openOverview();
      await selectBusiness(user, "住宅建築 — 建設業");
      await enterStrength(user, "1つ目（必須）", "短納期");
      await clickNext(user);
      expect(screen.getByText(/受注形態を1つ以上選択/)).toBeTruthy();
      await checkOption(user, "元請");
      await clickNext(user);
      expect(await screen.findByRole("heading", { name: "事業部門" })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "受注形態を1つも選んでいないとき",
          When: [START, "事業概要で、ビジネス『住宅建築 — 建設業』を選ぶ"],
          Then: "事業概要に『受注形態を選ぶと、行っている業務の候補が表示されます。』と表示される",
        },
      ],
    },
    async () => {
      const user = await openOverview();
      await selectBusiness(user, "住宅建築 — 建設業");
      expect(await screen.findByText(/業務の候補が表示されます/)).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [START, "事業概要で、ビジネス『住宅建築 — 建設業』を選ぶ", "事業概要で、受注形態『元請』を選ぶ"],
          Then: "事業部門の業務の候補に、『元請として請負契約を結ぶ』が表示される",
        },
      ],
    },
    async () => {
      const user = await openOverview();
      await selectBusiness(user, "住宅建築 — 建設業");
      await checkOption(user, "元請");
      await screen.findByRole("checkbox", { name: "元請として請負契約を結ぶ" });
      expect(screen.getByRole("checkbox", { name: "元請として請負契約を結ぶ" })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [START, "事業概要で、ビジネス『住宅建築 — 建設業』を選ぶ", "事業概要で、受注形態『元請』を選ぶ"],
          Then: "事業部門の業務の候補に、『現場の工程を管理する』が表示される",
        },
      ],
    },
    async () => {
      const user = await openOverview();
      await selectBusiness(user, "住宅建築 — 建設業");
      await checkOption(user, "元請");
      await screen.findByRole("checkbox", { name: "元請として請負契約を結ぶ" });
      expect(screen.getByRole("checkbox", { name: "現場の工程を管理する" })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "受注形態を1つも選んでいないとき",
          When: [START, "事業概要で、ビジネス『住宅建築 — 建設業』を選ぶ", "事業概要で、受注形態『元請』を選ぶ"],
          Then: "事業部門の業務の候補に、『下請として請負内容を確認する』は表示されない",
        },
      ],
    },
    async () => {
      const user = await openOverview();
      await selectBusiness(user, "住宅建築 — 建設業");
      await checkOption(user, "元請");
      await screen.findByRole("checkbox", { name: "元請として請負契約を結ぶ" });
      expect(screen.queryByRole("checkbox", { name: "下請として請負内容を確認する" })).toBeNull();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [
            START,
            "事業概要で、ビジネス『住宅建築 — 建設業』を選ぶ",
            "事業概要で、受注形態『元請』を選ぶ",
            "事業概要で、事業部門の業務『元請として請負契約を結ぶ』を選ぶ",
            "事業概要で、受注形態『元請』の選択を外す",
          ],
          Then: "事業概要に『形態の選択を変えたため、対象外になった業務の選択と回答を破棄しました。』と表示される",
        },
      ],
    },
    async () => {
      const user = await openOverview();
      await selectBusiness(user, "住宅建築 — 建設業");
      await checkOption(user, "元請");
      await checkOption(user, "元請として請負契約を結ぶ");
      await user.click(screen.getByRole("checkbox", { name: "元請" }));
      expect(screen.getByText(/形態の選択を変えたため.*破棄しました/)).toBeTruthy();
    },
  );
});

describe("[本体:事業内容入力:事業概要]ビジネスの変更", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [START, ...METAL_OVERVIEW_INPUTS, "事業概要で、ビジネスを『製パン・菓子製造』に変える"],
          Then: "事業概要に『ビジネスを変えたため、形態の選択と、選んだ業務・回答を破棄しました。』と表示される",
        },
      ],
    },
    async () => {
      const user = await openOverview();
      await completeMetalOverview(user);
      await selectBusiness(user, "製パン・菓子製造");
      expect(screen.getByText(/ビジネスを変えたため.*破棄しました/)).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [START, ...METAL_OVERVIEW_INPUTS, "事業概要で、ビジネスを『製パン・菓子製造』に変える"],
          Then: "事業概要の強みの1つ目は『短納期』のままになる",
        },
      ],
    },
    async () => {
      const user = await openOverview();
      await completeMetalOverview(user);
      await selectBusiness(user, "製パン・菓子製造");
      expect((await screen.findByLabelText<HTMLInputElement>("1つ目（必須）")).value).toBe("短納期");
    },
  );
});

describe("[本体:事業内容入力:事業概要]業務の候補の取得", () => {
  const failLoadingMetalTasks = () =>
    server.use(
      http.get(buildDiagnosisInputPath(METAL_BUSINESS_ID), () =>
        createErrorResponse("internal_error", "診断に必要な情報を取得できませんでした", 500),
      ),
    );
  const recoverLoadingMetalTasks = () =>
    server.use(
      http.get(buildDiagnosisInputPath(METAL_BUSINESS_ID), () => HttpResponse.json(metalDiagnosisInputFixture)),
    );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗", "回復確認"],
      steps: [
        {
          Given: "サーバーの障害で、ビジネス『金属加工』の事業部門の業務の候補を読み込めないとき",
          When: [START, "事業概要で、ビジネス『金属加工 — 製造業』を選ぶ"],
          Then: `事業概要に『${LOAD_FAILED_MESSAGE}』と表示される`,
        },
        {
          Given: "サーバーが復旧したとき",
          When: ["事業概要で、『事業部門の業務の候補を読み込み直す』を押す"],
          Then: "事業部門の業務の候補に、『加工方法を決定する』が表示される",
        },
      ],
    },
    async () => {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      failLoadingMetalTasks();
      const user = await openOverview();
      await selectBusiness(user, "金属加工 — 製造業");
      expect(await screen.findByText(LOAD_FAILED_PATTERN)).toBeTruthy();
      recoverLoadingMetalTasks();
      await user.click(screen.getByRole("button", { name: "事業部門の業務の候補を読み込み直す" }));
      expect(await screen.findByRole("checkbox", { name: "加工方法を決定する" })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗", "回復確認"],
      steps: [
        {
          Given: "サーバーの障害で、ビジネス『金属加工』の事業部門の業務の候補を読み込めないとき",
          When: [START, "事業概要で、ビジネス『金属加工 — 製造業』を選ぶ"],
          Then: `事業概要に『${LOAD_FAILED_MESSAGE}』と表示される`,
        },
        {
          Given: "サーバーが復旧したとき",
          When: ["事業概要で、『事業部門の業務の候補を読み込み直す』を押す"],
          Then: `事業概要の『${LOAD_FAILED_MESSAGE}』の表示が消える`,
        },
      ],
    },
    async () => {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      failLoadingMetalTasks();
      const user = await openOverview();
      await selectBusiness(user, "金属加工 — 製造業");
      expect(await screen.findByText(LOAD_FAILED_PATTERN)).toBeTruthy();
      recoverLoadingMetalTasks();
      await user.click(screen.getByRole("button", { name: "事業部門の業務の候補を読み込み直す" }));
      await screen.findByRole("checkbox", { name: "加工方法を決定する" });
      expect(screen.queryByText(LOAD_FAILED_PATTERN)).toBeNull();
    },
  );

  const lateMetalResponseOperations = [
    START,
    "事業概要で、ビジネス『金属加工 — 製造業』を選ぶ",
    "事業概要で、業種を『建設業』に変える",
    "事業概要で、ビジネス『住宅建築』を選ぶ",
    "事業概要で、受注形態『元請』を選ぶ",
    "『金属加工』の事業部門の業務の候補の読み込みが終わるまで待つ",
  ] as const;

  async function showHouseTasksBeforeMetalResponse() {
    const metalResponse = createDeferred();
    server.use(
      http.get(buildDiagnosisInputPath(METAL_BUSINESS_ID), async () => {
        await metalResponse.promise;
        return HttpResponse.json(metalDiagnosisInputFixture);
      }),
    );
    const user = await openOverview();
    await selectBusiness(user, "金属加工 — 製造業");
    await user.selectOptions(screen.getByRole("combobox", { name: "業種" }), "建設業");
    await selectBusiness(user, "住宅建築");
    await checkOption(user, "元請");
    await screen.findByRole("checkbox", { name: "元請として請負契約を結ぶ" });
    metalResponse.resolve();
    await waitFor(() => expect(screen.queryByText(/読み込み中/)).toBeNull());
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネス『金属加工』の事業部門の業務の候補の読み込みに、時間がかかっているとき",
          When: lateMetalResponseOperations,
          Then: "事業部門の業務の候補に、『元請として請負契約を結ぶ』が表示されたままになる",
        },
      ],
    },
    async () => {
      await showHouseTasksBeforeMetalResponse();
      expect(screen.getByRole("checkbox", { name: "元請として請負契約を結ぶ" })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ビジネス『金属加工』の事業部門の業務の候補の読み込みに、時間がかかっているとき",
          When: lateMetalResponseOperations,
          Then: "事業部門の業務の候補に、『加工方法を決定する』は表示されない",
        },
      ],
    },
    async () => {
      await showHouseTasksBeforeMetalResponse();
      expect(screen.queryByRole("checkbox", { name: "加工方法を決定する" })).toBeNull();
    },
  );
});

const AI_RETURNS_NO_QUESTION = "AI が、質問を 1 問も返さないとき";
const GENERATION_IS_SLOW = "質問の生成に、時間がかかっているとき";
const WAIT_FOR_GENERATION = "質問の生成が終わるまで待つ";
const GIVEN_NO_METHOD_SHORT_DELIVERY_QUESTION = "固有プロセス『加工方法を決定する』と強み『短納期』の質問が無いとき";
const GIVEN_NO_METHOD_SHORT_DELIVERY_QUESTION_AND_SMALL_LOT_QUESTION =
  "固有プロセス『加工方法を決定する』と強み『短納期』の質問が無く、強み『小ロット対応』の質問が有るとき";
const OPEN_METHOD_TASK = "事業部門で、価値創出の業務『加工方法を決定する』を開く";
const ANSWER_ESTIMATE_SCHEDULE_UNKNOWN =
  "事業部門で、価値創出の業務『工数を見積もり、納期を回答する』『設備・作業を割り当てる』の回答の選択に『わからない・特になし』を選ぶ";
const ANSWER_ESTIMATE_SCHEDULE_BOTH_STRENGTHS_UNKNOWN =
  "事業部門で、価値創出の業務『工数を見積もり、納期を回答する』『設備・作業を割り当てる』の強み『短納期』『小ロット対応』の回答の選択に『わからない・特になし』を選ぶ";
const ANSWER_METHOD_SMALL_LOT_UNKNOWN =
  "事業部門で、価値創出の業務『加工方法を決定する』の強み『小ロット対応』の回答の選択に『わからない・特になし』を選ぶ";
const ANSWER_RECORD_NO_ISSUE = METAL_DIVISION_ANSWERS[1];
const DIVISION_NEXT = METAL_DIVISION_ANSWERS[2];
const ENTER_SECOND_STRENGTH = "事業概要で、強みの2つ目に『小ロット対応』を入力する";
const OVERVIEW_WITH_TWO_STRENGTHS = [
  METAL_OVERVIEW_INPUTS[0],
  METAL_OVERVIEW_INPUTS[1],
  ENTER_SECOND_STRENGTH,
  METAL_OVERVIEW_INPUTS[2],
] as const;
const OPEN_DIVISION_WITHOUT_METHOD_QUESTION = [
  START,
  ...METAL_OVERVIEW_INPUTS,
  OVERVIEW_NEXT,
  ANSWER_ESTIMATE_SCHEDULE_UNKNOWN,
  ANSWER_RECORD_NO_ISSUE,
  OPEN_METHOD_TASK,
] as const;
const OPEN_DIVISION_WITHOUT_METHOD_SHORT_DELIVERY_QUESTION = [
  START,
  ...OVERVIEW_WITH_TWO_STRENGTHS,
  OVERVIEW_NEXT,
  ANSWER_ESTIMATE_SCHEDULE_BOTH_STRENGTHS_UNKNOWN,
  ANSWER_RECORD_NO_ISSUE,
  OPEN_METHOD_TASK,
] as const;

describe("[本体:事業内容入力:事業概要]質問の生成中の入力の制限", () => {
  const HOUSE_OVERVIEW_INPUTS = [
    START,
    "事業概要で、ビジネス『住宅建築 — 建設業』を選ぶ",
    "事業概要で、強みの1つ目に『短納期』を入力する",
    "事業概要で、受注形態『元請』を選ぶ",
    "事業概要で、事業部門の業務『元請として請負契約を結ぶ』を選ぶ",
    OVERVIEW_NEXT,
  ] as const;
  const BACK_TO_OVERVIEW = "事業部門で、『← 戻る』を押す";

  const lockableFields = [
    {
      subject: "事業概要の業種",
      locked: "選べない",
      unlocked: "選べる",
      find: () => screen.getByRole("combobox", { name: "業種" }),
    },
    {
      subject: "事業概要のビジネスの検索欄",
      locked: "入力できない",
      unlocked: "入力できる",
      find: () => screen.getByRole("searchbox", { name: "ビジネス" }),
    },
    {
      subject: "事業概要のビジネスの候補",
      locked: "選べない",
      unlocked: "選べる",
      find: () => screen.getByRole("combobox", { name: "ビジネスの候補" }),
    },
    {
      subject: "事業概要の強みの1つ目の入力欄",
      locked: "入力できない",
      unlocked: "入力できる",
      find: () => screen.getByRole("textbox", { name: "1つ目（必須）" }),
    },
    {
      subject: "事業概要の受注形態『元請』",
      locked: "選べない",
      unlocked: "選べる",
      find: () => screen.getByRole("checkbox", { name: "元請" }),
    },
    {
      subject: "事業概要の事業部門の業務『元請として請負契約を結ぶ』",
      locked: "選べない",
      unlocked: "選べる",
      find: () => screen.getByRole("checkbox", { name: "元請として請負契約を結ぶ" }),
    },
  ] as const;

  async function pressNextWithHouseOverview(): Promise<UserEvent> {
    const user = await openOverview();
    await completeHouseOverview(user);
    await clickNext(user);
    return user;
  }

  for (const field of lockableFields) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: "正常系",
        steps: [
          {
            Given: GENERATION_IS_SLOW,
            When: HOUSE_OVERVIEW_INPUTS,
            Then: `${field.subject}は、${field.locked}状態になる`,
          },
        ],
      },
      async () => {
        const response = createDeferred();
        respondToQuestionsAfter(response.promise);
        await pressNextWithHouseOverview();
        await screen.findByText(/質問を作成しています/);
        expect(field.find().matches(":disabled")).toBe(true);
        response.resolve();
        await screen.findByRole("heading", { name: "事業部門" });
      },
    );
  }

  for (const field of lockableFields) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: "正常系",
        steps: [
          {
            When: [...HOUSE_OVERVIEW_INPUTS, BACK_TO_OVERVIEW],
            Then: `${field.subject}は、${field.unlocked}状態になる`,
          },
        ],
      },
      async () => {
        respondToQuestionsWithout([]);
        const user = await pressNextWithHouseOverview();
        await screen.findByRole("heading", { name: "事業部門" });
        await user.click(screen.getByRole("button", { name: "← 戻る" }));
        await screen.findByRole("heading", { name: "事業概要" });
        expect(field.find().matches(":disabled")).toBe(false);
      },
    );
  }

  for (const field of lockableFields) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: "異常系",
        観点: ["外部依存の失敗"],
        steps: [
          {
            Given: AI_RETURNS_NO_QUESTION,
            When: [...HOUSE_OVERVIEW_INPUTS, WAIT_FOR_GENERATION],
            Then: `${field.subject}は、${field.unlocked}状態になる`,
          },
        ],
      },
      async () => {
        vi.spyOn(console, "warn").mockImplementation(() => undefined);
        failToGenerateAnyQuestion();
        await pressNextWithHouseOverview();
        await screen.findByText(AI_OUTPUT_INVALID_PATTERN);
        expect(field.find().matches(":disabled")).toBe(false);
      },
    );
  }
});

describe("[本体:事業内容入力:事業部門]質問が無いときの表示", () => {
  const METHOD_QUESTION_TEXT = "加工方法を決定するのプロセスで、短納期に関わる工夫を教えてください。";
  const GIVEN_METHOD_QUESTION_EXISTS = `固有プロセス『加工方法を決定する』と強み『短納期』の質問『${METHOD_QUESTION_TEXT}』が有るとき`;
  const NOTICE_SHOWN = "事業部門に、強み『短納期』について『質問を表示できませんでした』を含む案内が表示される";
  const BACK_AND_NEXT_AND_OPEN = [
    "事業部門で、『← 戻る』を押す",
    "事業概要で、入力を変えずに『次へ →』を押す",
    OPEN_METHOD_TASK,
  ] as const;

  async function goBackAndPressNextWithQuestionAvailable(user: UserEvent): Promise<void> {
    server.resetHandlers();
    await user.click(screen.getByRole("button", { name: "← 戻る" }));
    await screen.findByRole("heading", { name: "事業概要" });
    await clickNext(user);
    await screen.findByRole("heading", { name: "事業部門" });
    await openTask(user, METHOD_TASK_NAME);
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["エッジケース"],
      steps: [
        {
          Given: GIVEN_NO_METHOD_SHORT_DELIVERY_QUESTION,
          When: OPEN_DIVISION_WITHOUT_METHOD_QUESTION,
          Then: NOTICE_SHOWN,
        },
      ],
    },
    async () => {
      await openMethodTaskWithoutQuestion();
      const notice = await screen.findByText(NO_QUESTION_NOTICE_PATTERN);
      expect(notice.textContent).toContain("短納期");
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["エッジケース"],
      steps: [
        {
          Given: GIVEN_NO_METHOD_SHORT_DELIVERY_QUESTION,
          When: OPEN_DIVISION_WITHOUT_METHOD_QUESTION,
          Then: "事業部門の『質問を表示できませんでした』を含む案内が、スクリーンリーダーへの状況の通知として表示される",
        },
      ],
    },
    async () => {
      await openMethodTaskWithoutQuestion();
      await screen.findByText(NO_QUESTION_NOTICE_PATTERN);
      const statuses = screen.getAllByRole("status");
      expect(statuses.some((status) => NO_QUESTION_NOTICE_PATTERN.test(status.textContent ?? ""))).toBe(true);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["エッジケース"],
      steps: [
        {
          Given: GIVEN_NO_METHOD_SHORT_DELIVERY_QUESTION,
          When: OPEN_DIVISION_WITHOUT_METHOD_QUESTION,
          Then: "事業部門の『次へ →』は押せる状態になる",
        },
      ],
    },
    async () => {
      await openMethodTaskWithoutQuestion();
      expect((screen.getByRole("button", { name: "次へ →" }) as HTMLButtonElement).disabled).toBe(false);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["エッジケース", "回復確認"],
      steps: [
        {
          Given: GIVEN_NO_METHOD_SHORT_DELIVERY_QUESTION,
          When: OPEN_DIVISION_WITHOUT_METHOD_QUESTION,
          Then: NOTICE_SHOWN,
        },
        {
          Given: GIVEN_METHOD_QUESTION_EXISTS,
          When: BACK_AND_NEXT_AND_OPEN,
          Then: "事業部門の『質問を表示できませんでした』を含む案内が消える",
        },
      ],
    },
    async () => {
      const user = await openMethodTaskWithoutQuestion();
      const notice = await screen.findByText(NO_QUESTION_NOTICE_PATTERN);
      expect(notice.textContent).toContain("短納期");
      await goBackAndPressNextWithQuestionAvailable(user);
      expect(screen.queryByText(NO_QUESTION_NOTICE_PATTERN)).toBeNull();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["エッジケース", "回復確認"],
      steps: [
        {
          Given: GIVEN_NO_METHOD_SHORT_DELIVERY_QUESTION,
          When: OPEN_DIVISION_WITHOUT_METHOD_QUESTION,
          Then: NOTICE_SHOWN,
        },
        {
          Given: GIVEN_METHOD_QUESTION_EXISTS,
          When: BACK_AND_NEXT_AND_OPEN,
          Then: `事業部門の業務『加工方法を決定する』の質問『${METHOD_QUESTION_TEXT}』が表示される`,
        },
      ],
    },
    async () => {
      const user = await openMethodTaskWithoutQuestion();
      const notice = await screen.findByText(NO_QUESTION_NOTICE_PATTERN);
      expect(notice.textContent).toContain("短納期");
      await goBackAndPressNextWithQuestionAvailable(user);
      expect(await screen.findByRole("group", { name: METHOD_QUESTION_TEXT })).toBeTruthy();
    },
  );
});

describe("[本体:事業内容入力:事業部門]質問が無い強みの回答の扱い", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: GIVEN_NO_METHOD_SHORT_DELIVERY_QUESTION,
          When: OPEN_DIVISION_WITHOUT_METHOD_QUESTION,
          Then: "事業部門の業務『加工方法を決定する』は『完了』になる",
        },
      ],
    },
    async () => {
      await openMethodTaskWithoutQuestion();
      expect(screen.getByRole("button", { name: "加工方法を決定する、完了" })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: GIVEN_NO_METHOD_SHORT_DELIVERY_QUESTION_AND_SMALL_LOT_QUESTION,
          When: OPEN_DIVISION_WITHOUT_METHOD_SHORT_DELIVERY_QUESTION,
          Then: "事業部門の『次へ →』は押せない状態になる",
        },
      ],
    },
    async () => {
      await openMethodTaskWithoutShortDeliveryQuestionOfTwoStrengths();
      expect((screen.getByRole("button", { name: "次へ →" }) as HTMLButtonElement).disabled).toBe(true);
    },
  );
});

describe("[本体:事業内容入力:事業部門]質問の生成", () => {
  const generateQuestions = [START, ...METAL_OVERVIEW_INPUTS, OVERVIEW_NEXT] as const;

  async function openFirstQuestion() {
    const user = await openDivision();
    await user.click(await screen.findByRole("button", { name: "加工方法を決定する、未回答" }));
    return screen.getByRole("group", {
      name: "加工方法を決定するのプロセスで、短納期に関わる工夫を教えてください。",
    });
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given:
            "価値創出の業務『加工方法を決定する』の質問が『加工方法を決定するのプロセスで、短納期に関わる工夫を教えてください。』のとき",
          When: [...generateQuestions, "事業部門で、価値創出の業務『加工方法を決定する』を開く"],
          Then: "事業部門に、『加工方法を決定する』の質問『加工方法を決定するのプロセスで、短納期に関わる工夫を教えてください。』が表示される",
        },
      ],
    },
    async () => {
      const question = await openFirstQuestion();
      expect(question).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given:
            "価値創出の業務『加工方法を決定する』の質問の回答例が『加工方法を決定するで、過去の案件を参考にしている』のとき",
          When: [...generateQuestions, "事業部門で、価値創出の業務『加工方法を決定する』を開く"],
          Then: "事業部門の『加工方法を決定する』の質問に、回答例『加工方法を決定するで、過去の案件を参考にしている』が表示される",
        },
      ],
    },
    async () => {
      const question = await openFirstQuestion();
      expect(within(question).getByText(/過去の案件を参考にしている/)).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [{ When: generateQuestions, Then: "質問の生成に、ビジネス『金属加工』が送られる" }],
    },
    async () => {
      await openDivision();
      await screen.findByRole("heading", { name: "事業部門" });
      expect(receivedBodies.questions).toEqual([expect.objectContaining({ businessId: METAL_BUSINESS_ID })]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [{ When: generateQuestions, Then: "質問の生成に、強み『短納期』が送られる" }],
    },
    async () => {
      await openDivision();
      await screen.findByRole("heading", { name: "事業部門" });
      expect(receivedBodies.questions).toEqual([expect.objectContaining({ strengths: ["短納期"] })]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: generateQuestions,
          Then: "質問の生成に、価値創出の業務『加工方法を決定する』『工数を見積もり、納期を回答する』『設備・作業を割り当てる』が送られる",
        },
      ],
    },
    async () => {
      await openDivision();
      await screen.findByRole("heading", { name: "事業部門" });
      expect(receivedBodies.questions).toEqual([
        expect.objectContaining({
          processIds: ["test-process-method", "test-process-estimate", "test-process-schedule"],
        }),
      ]);
    },
  );

  const failQuestions = (code: ApiErrorCode, message: string, status: number) =>
    server.use(http.post(API_PATHS.questions, () => createErrorResponse(code, message, status)));

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗", "回復確認"],
      steps: [
        {
          Given: "AIを利用できないとき",
          When: generateQuestions,
          Then: `事業概要に『${AI_UNAVAILABLE_MESSAGE}』と表示される`,
        },
        {
          Given: "AIを利用できるようになったとき",
          When: [OVERVIEW_NEXT],
          Then: "診断の入力画面の事業部門が表示される",
        },
      ],
    },
    async () => {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      failQuestions("ai_unavailable", AI_UNAVAILABLE_MESSAGE, 503);
      const user = await openOverview();
      await completeMetalOverview(user);
      await clickNext(user);
      expect(await screen.findByText(AI_UNAVAILABLE_PATTERN)).toBeTruthy();
      server.resetHandlers();
      await clickNext(user);
      expect(await screen.findByRole("heading", { name: "事業部門" })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗", "回復確認"],
      steps: [
        {
          Given: "AIを利用できないとき",
          When: generateQuestions,
          Then: `事業概要に『${AI_UNAVAILABLE_MESSAGE}』と表示される`,
        },
        {
          Given: "AIを利用できるようになったとき",
          When: [OVERVIEW_NEXT],
          Then: `事業概要の『${AI_UNAVAILABLE_MESSAGE}』の表示が消える`,
        },
      ],
    },
    async () => {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      failQuestions("ai_unavailable", AI_UNAVAILABLE_MESSAGE, 503);
      const user = await openOverview();
      await completeMetalOverview(user);
      await clickNext(user);
      expect(await screen.findByText(AI_UNAVAILABLE_PATTERN)).toBeTruthy();
      server.resetHandlers();
      await clickNext(user);
      await screen.findByRole("heading", { name: "事業部門" });
      expect(screen.queryByText(AI_UNAVAILABLE_PATTERN)).toBeNull();
    },
  );

  const AI_RETURNS_METHOD_QUESTION =
    "AI が、固有プロセス『加工方法を決定する』と強み『短納期』の質問『加工方法を決定するのプロセスで、短納期に関わる工夫を教えてください。』を返すとき";
  const generateQuestionsAndWait = [...generateQuestions, WAIT_FOR_GENERATION] as const;

  async function failToGenerateThenPressNextAgain() {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    failToGenerateAnyQuestion();
    const user = await openOverview();
    await completeMetalOverview(user);
    await clickNext(user);
    await screen.findByText(AI_OUTPUT_INVALID_PATTERN);
    server.resetHandlers();
    await clickNext(user);
    await screen.findByRole("heading", { name: "事業部門" });
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗", "回復確認"],
      steps: [
        {
          Given: AI_RETURNS_NO_QUESTION,
          When: generateQuestionsAndWait,
          Then: "事業概要に『AIの回答を確認できませんでした』と表示される",
        },
        {
          Given: AI_RETURNS_METHOD_QUESTION,
          When: ["事業概要で、『次へ →』を押す", WAIT_FOR_GENERATION],
          Then: "診断の入力画面の事業部門が表示される",
        },
      ],
    },
    async () => {
      await failToGenerateThenPressNextAgain();
      expect(screen.getByRole("heading", { name: "事業部門" })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗", "回復確認"],
      steps: [
        {
          Given: AI_RETURNS_NO_QUESTION,
          When: generateQuestionsAndWait,
          Then: "事業概要に『AIの回答を確認できませんでした』と表示される",
        },
        {
          Given: AI_RETURNS_METHOD_QUESTION,
          When: ["事業概要で、『次へ →』を押す", WAIT_FOR_GENERATION],
          Then: "事業概要の『AIの回答を確認できませんでした』の表示が消える",
        },
      ],
    },
    async () => {
      await failToGenerateThenPressNextAgain();
      expect(screen.queryByText(AI_OUTPUT_INVALID_PATTERN)).toBeNull();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: "AIを利用できないとき",
          When: generateQuestions,
          Then: "事業概要が表示されたままになる",
        },
      ],
    },
    async () => {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      failQuestions("ai_unavailable", AI_UNAVAILABLE_MESSAGE, 503);
      const user = await openOverview();
      await completeMetalOverview(user);
      await clickNext(user);
      await screen.findByText(AI_UNAVAILABLE_PATTERN);
      expect(screen.getByRole("heading", { name: "事業概要" })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      steps: [
        {
          Given: "質問の生成が、全体の利用上限に達しているとき",
          When: generateQuestions,
          Then: `事業概要に『${GLOBAL_LIMIT_MESSAGE}』と表示される`,
        },
      ],
    },
    async () => {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      failQuestions("global_daily_limit_reached", GLOBAL_LIMIT_MESSAGE, 429);
      const user = await openOverview();
      await completeMetalOverview(user);
      await clickNext(user);
      expect(await screen.findByText(GLOBAL_LIMIT_PATTERN)).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      steps: [
        {
          Given: "質問の生成が、全体の利用上限に達しているとき",
          When: generateQuestions,
          Then: "事業概要の強みの1つ目は『短納期』のままになる",
        },
      ],
    },
    async () => {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      failQuestions("global_daily_limit_reached", GLOBAL_LIMIT_MESSAGE, 429);
      const user = await openOverview();
      await completeMetalOverview(user);
      await clickNext(user);
      await screen.findByText(GLOBAL_LIMIT_PATTERN);
      expect((await screen.findByLabelText<HTMLInputElement>("1つ目（必須）")).value).toBe("短納期");
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      steps: [
        {
          Given: "質問の生成が、接続元ごとの利用上限に達しているとき",
          When: generateQuestions,
          Then: `事業概要に『${CLIENT_LIMIT_MESSAGE}』と表示される`,
        },
      ],
    },
    async () => {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      failQuestions("client_daily_limit_reached", CLIENT_LIMIT_MESSAGE, 429);
      const user = await openOverview();
      await completeMetalOverview(user);
      await clickNext(user);
      expect(await screen.findByText(CLIENT_LIMIT_PATTERN)).toBeTruthy();
    },
  );

  const doubleNext = [START, ...METAL_OVERVIEW_INPUTS, OVERVIEW_NEXT, OVERVIEW_NEXT] as const;

  async function pressNextTwiceWhileGenerating(
    check: (next: HTMLButtonElement) => void | Promise<void>,
  ): Promise<void> {
    const response = createDeferred();
    server.use(
      http.post(API_PATHS.questions, async ({ request }) => {
        receivedBodies.questions.push(await request.json());
        await response.promise;
        return HttpResponse.json({ questions: [] });
      }),
    );
    const user = await openOverview();
    await completeMetalOverview(user);
    const next = screen.getByRole("button", { name: "次へ →" });
    await user.click(next);
    await user.click(next);
    await screen.findByText(/質問を作成しています/);
    await check(next as HTMLButtonElement);
    response.resolve();
    await screen.findByRole("heading", { name: "事業部門" });
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      steps: [
        {
          Given: "質問の生成に、時間がかかっているとき",
          When: doubleNext,
          Then: THEN_QUESTIONS_SENT_ONCE,
        },
      ],
    },
    async () => {
      await pressNextTwiceWhileGenerating(() => undefined);
      expect(receivedBodies.questions).toEqual([
        {
          businessId: METAL_BUSINESS_ID,
          strengths: ["短納期"],
          processIds: ["test-process-method", "test-process-estimate", "test-process-schedule"],
        },
      ]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      steps: [
        {
          Given: "質問の生成に、時間がかかっているとき",
          When: doubleNext,
          Then: "事業概要の『次へ →』は押せない状態になる",
        },
      ],
    },
    async () => {
      await pressNextTwiceWhileGenerating((next) => {
        expect(next.disabled).toBe(true);
      });
    },
  );

  const backAndNext = [
    START,
    ...METAL_OVERVIEW_INPUTS,
    OVERVIEW_NEXT,
    "事業部門で、『← 戻る』を押す",
    "事業概要で、入力を変えずに『次へ →』を押す",
  ] as const;

  async function goBackAndNext() {
    const user = await openDivision();
    await screen.findByRole("heading", { name: "事業部門" });
    await user.click(screen.getByRole("button", { name: "← 戻る" }));
    await clickNext(user);
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: backAndNext,
          Then: THEN_QUESTIONS_SENT_ONCE,
        },
      ],
    },
    async () => {
      await goBackAndNext();
      await screen.findByRole("heading", { name: "事業部門" });
      expect(receivedBodies.questions).toEqual([
        {
          businessId: METAL_BUSINESS_ID,
          strengths: ["短納期"],
          processIds: ["test-process-method", "test-process-estimate", "test-process-schedule"],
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
          When: backAndNext,
          Then: "診断の入力画面の事業部門が表示される",
        },
      ],
    },
    async () => {
      await goBackAndNext();
      expect(await screen.findByRole("heading", { name: "事業部門" })).toBeTruthy();
    },
  );
});

describe("[本体:事業内容入力:事業部門]業務ごとの回答", () => {
  const openDivisionOperations = [START, ...METAL_OVERVIEW_INPUTS, OVERVIEW_NEXT] as const;
  const noAnswerGiven = `事業部門の業務${METAL_TASKS}のどれにも回答していないとき`;

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: noAnswerGiven,
          When: openDivisionOperations,
          Then: "事業部門に『0 / 4 件完了』と表示される",
        },
      ],
    },
    async () => {
      await openDivision();
      expect(await screen.findByText("0 / 4 件完了")).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: noAnswerGiven,
          When: openDivisionOperations,
          Then: "事業部門の『次へ →』は押せない状態になる",
        },
      ],
    },
    async () => {
      await openDivision();
      await screen.findByText("0 / 4 件完了");
      expect((screen.getByRole("button", { name: "次へ →" }) as HTMLButtonElement).disabled).toBe(true);
    },
  );

  const answerUnknown = [
    ...openDivisionOperations,
    "事業部門で、価値創出の業務『加工方法を決定する』を開く",
    "事業部門で、回答の選択に『わからない・特になし』を選ぶ",
  ] as const;

  async function answerFirstTaskAsUnknown() {
    const user = await openDivision();
    await user.click(await screen.findByRole("button", { name: "加工方法を決定する、未回答" }));
    await user.selectOptions(await screen.findByRole("combobox", { name: "回答の選択" }), "わからない・特になし");
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: noAnswerGiven,
          When: answerUnknown,
          Then: "事業部門に『1 / 4 件完了』と表示される",
        },
      ],
    },
    async () => {
      await answerFirstTaskAsUnknown();
      expect(screen.getByText("1 / 4 件完了")).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: answerUnknown,
          Then: "事業部門の業務『加工方法を決定する』は『完了』になる",
        },
      ],
    },
    async () => {
      await answerFirstTaskAsUnknown();
      expect(screen.getByRole("button", { name: "加工方法を決定する、完了" })).toBeTruthy();
    },
  );

  async function openRecordTask() {
    const user = await openDivision();
    await user.click(await screen.findByRole("button", { name: "加工・検査実績を記録する、未回答" }));
    return user;
  }

  const noSystemGiven = "紙・口頭が100%、Excel・スプレッドシートが0%、システムが0%のとき";
  const findSystemCard = () => screen.getByRole("region", { name: "加工・検査実績を記録するのシステム化状況" });

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: noSystemGiven,
          When: [...openDivisionOperations, OPEN_RECORD_TASK],
          Then: "事業部門の『システムのデータを分析している』は選べない状態になる",
        },
      ],
    },
    async () => {
      await openRecordTask();
      expect(
        within(findSystemCard()).getByRole("checkbox", { name: "システムのデータを分析している" }).matches(":disabled"),
      ).toBe(true);
    },
  );

  const enterSystemPercent = [
    ...openDivisionOperations,
    OPEN_RECORD_TASK,
    "事業部門で、『システムの割合（%）』に60を入力する",
    "事業部門で、『システムの割合（%）』から次の欄に移る",
  ] as const;

  async function enterSystemPercent60() {
    const user = await openRecordTask();
    const systemInput = within(findSystemCard()).getByLabelText("システム");
    await user.clear(systemInput);
    await user.type(systemInput, "60");
    await user.tab();
    return systemInput as HTMLInputElement;
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: noSystemGiven,
          When: enterSystemPercent,
          Then: "事業部門の紙・口頭の割合は40%になる",
        },
      ],
    },
    async () => {
      await enterSystemPercent60();
      expect((within(findSystemCard()).getByLabelText("紙・口頭") as HTMLInputElement).value).toBe("40");
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: enterSystemPercent,
          Then: "事業部門のシステムの割合は60%のままになる",
        },
      ],
    },
    async () => {
      const systemInput = await enterSystemPercent60();
      expect(systemInput.value).toBe("60");
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: noSystemGiven,
          When: enterSystemPercent,
          Then: "事業部門の『システムのデータを分析している』は選べる状態になる",
        },
      ],
    },
    async () => {
      await enterSystemPercent60();
      expect(
        within(findSystemCard()).getByRole("checkbox", { name: "システムのデータを分析している" }).matches(":disabled"),
      ).toBe(false);
    },
  );
});

describe("[本体:事業内容入力:事業部門]業務の切り替え", () => {
  const openDivisionOperations = [START, ...METAL_OVERVIEW_INPUTS, OVERVIEW_NEXT] as const;
  const OPEN_FIRST_TASK = "事業部門で、価値創出の業務『加工方法を決定する』を開く";
  const PRESS_NEXT_TASK = "事業部門で、『次の業務へ →』を押す";
  const PRESS_PREVIOUS_TASK = "事業部門で、『← 前の業務へ』を押す";

  async function openFirstTask() {
    const user = await openDivision();
    await user.click(await screen.findByRole("button", { name: "加工方法を決定する、未回答" }));
    return user;
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [...openDivisionOperations, OPEN_FIRST_TASK, PRESS_NEXT_TASK],
          Then: "事業部門に、『工数を見積もり、納期を回答する』の質問『工数を見積もり、納期を回答するのプロセスで、短納期に関わる工夫を教えてください。』が表示される",
        },
      ],
    },
    async () => {
      const user = await openFirstTask();
      await user.click(screen.getByRole("button", { name: "次の業務へ →" }));
      expect(
        screen.getByRole("group", {
          name: "工数を見積もり、納期を回答するのプロセスで、短納期に関わる工夫を教えてください。",
        }),
      ).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [...openDivisionOperations, OPEN_FIRST_TASK, PRESS_NEXT_TASK, PRESS_PREVIOUS_TASK],
          Then: "事業部門に、『加工方法を決定する』の質問『加工方法を決定するのプロセスで、短納期に関わる工夫を教えてください。』が表示される",
        },
      ],
    },
    async () => {
      const user = await openFirstTask();
      await user.click(screen.getByRole("button", { name: "次の業務へ →" }));
      await user.click(screen.getByRole("button", { name: "← 前の業務へ" }));
      expect(
        screen.getByRole("group", {
          name: "加工方法を決定するのプロセスで、短納期に関わる工夫を教えてください。",
        }),
      ).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          When: [...openDivisionOperations, OPEN_FIRST_TASK],
          Then: "事業部門の『← 前の業務へ』は押せない状態になる",
        },
      ],
    },
    async () => {
      await openFirstTask();
      expect((screen.getByRole("button", { name: "← 前の業務へ" }) as HTMLButtonElement).disabled).toBe(true);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          When: [...openDivisionOperations, OPEN_RECORD_TASK],
          Then: "事業部門の『次の業務へ →』は押せない状態になる",
        },
      ],
    },
    async () => {
      const user = await openDivision();
      await user.click(await screen.findByRole("button", { name: "加工・検査実績を記録する、未回答" }));
      expect((screen.getByRole("button", { name: "次の業務へ →" }) as HTMLButtonElement).disabled).toBe(true);
    },
  );
});

describe("[本体:事業内容入力:間接部門]間接業務の回答", () => {
  const selectInvoice = [
    START,
    ...METAL_OVERVIEW_INPUTS,
    OVERVIEW_NEXT,
    ...METAL_DIVISION_ANSWERS,
    SELECT_INVOICE,
  ] as const;

  async function selectInvoiceTask() {
    const user = await openIndirect();
    await checkOption(user, "請求・入金確認");
    return user;
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: selectInvoice,
          Then: "間接部門の『請求・入金確認』の回答欄に、確認する内容『お金／確認する内容：請求書の発行、取引との照合、入金確認』が表示される",
        },
      ],
    },
    async () => {
      await selectInvoiceTask();
      const section = screen.getByRole("region", { name: "請求・入金確認の回答" });
      expect(within(section).getByText("お金／確認する内容：請求書の発行、取引との照合、入金確認")).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: selectInvoice,
          Then: "間接部門の『請求・入金確認』の回答欄に、困りごとの選択『ある』が表示される",
        },
      ],
    },
    async () => {
      await selectInvoiceTask();
      const section = screen.getByRole("region", { name: "請求・入金確認の回答" });
      expect(within(section).getByRole("radio", { name: "ある" })).toBeTruthy();
    },
  );

  const submitWithoutIssue = [...selectInvoice, SUBMIT] as const;

  async function submitInvoiceWithoutIssue() {
    vi.spyOn(HTMLInputElement.prototype, "reportValidity").mockImplementation(() => false);
    const user = await selectInvoiceTask();
    await user.click(screen.getByRole("button", { name: "診断する" }));
    return user;
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      steps: [
        {
          Given: "間接業務『請求・入金確認』の困りごとの有無を選んでいないとき",
          When: submitWithoutIssue,
          Then: "診断は送信されない",
        },
      ],
    },
    async () => {
      await submitInvoiceWithoutIssue();
      expect(receivedBodies.diagnoses).toEqual([]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["回復確認"],
      steps: [
        {
          Given: "間接業務『請求・入金確認』の困りごとの有無を選んでいないとき",
          When: submitWithoutIssue,
          Then: "間接部門が表示されたままになる",
        },
        {
          When: [INVOICE_NO_ISSUE, SUBMIT],
          Then: "診断結果の『攻めの投資』の見出しが表示される",
        },
      ],
    },
    async () => {
      const user = await submitInvoiceWithoutIssue();
      expect(screen.getByRole("heading", { name: "間接部門" })).toBeTruthy();
      await user.click(
        within(screen.getByRole("region", { name: "請求・入金確認の回答" })).getByRole("radio", { name: "ない" }),
      );
      await user.click(screen.getByRole("button", { name: "診断する" }));
      expect(await screen.findByRole("heading", { name: "攻めの投資" })).toBeTruthy();
    },
  );
});

describe("[本体:事業内容入力:診断の送信]診断の送信内容", () => {
  const submitInvoiceOperations = [
    START,
    ...METAL_OVERVIEW_INPUTS,
    OVERVIEW_NEXT,
    ...METAL_DIVISION_ANSWERS,
    SELECT_INVOICE,
    INVOICE_NO_ISSUE,
    SUBMIT,
  ] as const;

  async function submitMetalDiagnosis() {
    const user = await openIndirect();
    await checkOption(user, "請求・入金確認");
    await user.click(
      within(screen.getByRole("region", { name: "請求・入金確認の回答" })).getByRole("radio", { name: "ない" }),
    );
    await user.click(screen.getByRole("button", { name: "診断する" }));
    await screen.findByRole("heading", { name: "攻めの投資" });
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [{ When: submitInvoiceOperations, Then: "診断の送信に、ビジネス『金属加工』が送られる" }],
    },
    async () => {
      await submitMetalDiagnosis();
      expect(receivedBodies.diagnoses[0]).toMatchObject({ businessId: METAL_BUSINESS_ID });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [{ When: submitInvoiceOperations, Then: "診断の送信に、強み『短納期』が送られる" }],
    },
    async () => {
      await submitMetalDiagnosis();
      expect(receivedBodies.diagnoses[0]).toMatchObject({ strengths: ["短納期"] });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [{ When: submitInvoiceOperations, Then: "診断の送信に、選んだ形態は含まれない" }],
    },
    async () => {
      await submitMetalDiagnosis();
      expect(receivedBodies.diagnoses[0]).toMatchObject({ selectedFormIds: [] });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: submitInvoiceOperations,
          Then: "診断の送信に、価値創出の業務『加工方法を決定する』『工数を見積もり、納期を回答する』『設備・作業を割り当てる』が送られる",
        },
      ],
    },
    async () => {
      await submitMetalDiagnosis();
      expect(receivedBodies.diagnoses[0]).toMatchObject({
        valueCreationProcesses: [
          { processId: "test-process-method" },
          { processId: "test-process-estimate" },
          { processId: "test-process-schedule" },
        ],
      });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: submitInvoiceOperations,
          Then: "診断の送信に、価値創出の業務『加工方法を決定する』の強み『短納期』への回答『わからない・特になし』が送られる",
        },
      ],
    },
    async () => {
      await submitMetalDiagnosis();
      expect(receivedBodies.diagnoses[0]).toMatchObject({
        valueCreationProcesses: [
          { processId: "test-process-method", answers: [{ strength: "短納期", answer: { kind: "unknown" } }] },
          { processId: "test-process-estimate" },
          { processId: "test-process-schedule" },
        ],
      });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: submitInvoiceOperations,
          Then: "診断の送信に、省力化の業務『加工・検査実績を記録する』の困りごと『ない』が送られる",
        },
      ],
    },
    async () => {
      await submitMetalDiagnosis();
      expect(receivedBodies.diagnoses[0]).toMatchObject({
        laborSavingProcesses: [{ processId: "test-process-record", issue: { hasIssue: false } }],
      });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: submitInvoiceOperations,
          Then: "診断の送信に、間接業務『請求・入金確認』の困りごと『ない』が送られる",
        },
      ],
    },
    async () => {
      await submitMetalDiagnosis();
      expect(receivedBodies.diagnoses[0]).toMatchObject({
        indirectTasks: [{ indirectTaskId: "test-indirect-invoice", issue: { hasIssue: false } }],
      });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: submitInvoiceOperations,
          Then: "プロセスのつながりの読み取りに、価値創出の業務『加工方法を決定する』『工数を見積もり、納期を回答する』『設備・作業を割り当てる』と、省力化の業務『加工・検査実績を記録する』が、1回だけ送られる",
        },
      ],
    },
    async () => {
      await submitMetalDiagnosis();
      expect(receivedBodies.processLinks).toHaveLength(1);
      expect(receivedBodies.processLinks[0]).toMatchObject({
        valueCreationProcesses: [
          { processId: "test-process-method" },
          { processId: "test-process-estimate" },
          { processId: "test-process-schedule" },
        ],
        laborSavingProcesses: [{ processId: "test-process-record" }],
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
          Given: GIVEN_NO_METHOD_SHORT_DELIVERY_QUESTION_AND_SMALL_LOT_QUESTION,
          When: [
            START,
            ...OVERVIEW_WITH_TWO_STRENGTHS,
            OVERVIEW_NEXT,
            ANSWER_ESTIMATE_SCHEDULE_BOTH_STRENGTHS_UNKNOWN,
            ANSWER_METHOD_SMALL_LOT_UNKNOWN,
            ANSWER_RECORD_NO_ISSUE,
            DIVISION_NEXT,
            "間接部門で、間接業務『請求・入金確認』『給与計算』『経費精算』を選ぶ",
            "間接部門で、間接業務『請求・入金確認』『給与計算』『経費精算』の困りごとに『ない』を選ぶ",
            SUBMIT,
          ],
          Then: "診断の送信に、価値創出の業務『加工方法を決定する』は、強み『小ロット対応』への回答『わからない・特になし』の 1 件だけが送られる",
        },
      ],
    },
    async () => {
      const user = await openDivisionWithoutMethodShortDeliveryQuestion();
      await answerQuestionsAsUnknown(user, ESTIMATE_TASK_NAME, 2);
      await answerQuestionsAsUnknown(user, SCHEDULE_TASK_NAME, 2);
      await answerQuestionsAsUnknown(user, METHOD_TASK_NAME, 1);
      await user.click(await screen.findByRole("button", { name: "加工・検査実績を記録する、未回答" }));
      await answerCurrentLaborSavingAsNoIssue(user);
      await clickNext(user);
      await screen.findByRole("heading", { name: "間接部門" });
      const indirectTaskNames = ["請求・入金確認", "給与計算", "経費精算"];
      for (const name of indirectTaskNames) {
        await checkOption(user, name);
      }
      for (const name of indirectTaskNames) {
        const section = await screen.findByRole("region", { name: `${name}の回答` });
        await user.click(within(section).getByRole("radio", { name: "ない" }));
      }
      await user.click(screen.getByRole("button", { name: "診断する" }));
      await screen.findByRole("heading", { name: "攻めの投資" });
      expect(receivedBodies.diagnoses[0]).toMatchObject({
        valueCreationProcesses: [
          { processId: METHOD_PROCESS_ID, answers: [{ strength: "小ロット対応", answer: { kind: "unknown" } }] },
          { processId: "test-process-estimate" },
          { processId: "test-process-schedule" },
        ],
      });
    },
  );
});

describe("[本体:事業内容入力:診断の送信]診断の二重送信の防止", () => {
  const doubleSubmit = [
    START,
    ...METAL_OVERVIEW_INPUTS,
    OVERVIEW_NEXT,
    ...METAL_DIVISION_ANSWERS,
    SUBMIT,
    SUBMIT,
  ] as const;

  async function pressSubmitTwiceWhileDiagnosing(
    check: (submit: HTMLButtonElement) => void | Promise<void>,
  ): Promise<void> {
    const response = createDeferred();
    server.use(
      http.post(API_PATHS.diagnoses, async ({ request }) => {
        receivedBodies.diagnoses.push(await request.json());
        await response.promise;
        return createErrorResponse("ai_unavailable", AI_UNAVAILABLE_MESSAGE, 503);
      }),
    );
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const user = await openIndirect();
    const submit = screen.getByRole("button", { name: "診断する" });
    await user.click(submit);
    await user.click(submit);
    await screen.findByText(/診断しています/);
    await check(submit as HTMLButtonElement);
    response.resolve();
    await screen.findByText(AI_UNAVAILABLE_PATTERN);
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      steps: [
        {
          Given: "診断の送信に、時間がかかっているとき",
          When: doubleSubmit,
          Then: THEN_DIAGNOSIS_SENT_ONCE,
        },
      ],
    },
    async () => {
      await pressSubmitTwiceWhileDiagnosing(() => undefined);
      expect(receivedBodies.diagnoses).toEqual([
        expect.objectContaining({
          businessId: METAL_BUSINESS_ID,
          strengths: ["短納期"],
          valueCreationProcesses: [
            expect.objectContaining({ processId: "test-process-method" }),
            expect.objectContaining({ processId: "test-process-estimate" }),
            expect.objectContaining({ processId: "test-process-schedule" }),
          ],
          laborSavingProcesses: [expect.objectContaining({ processId: "test-process-record" })],
        }),
      ]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      steps: [
        {
          Given: "診断の送信に、時間がかかっているとき",
          When: doubleSubmit,
          Then: "間接部門の『診断する』は押せない状態になる",
        },
      ],
    },
    async () => {
      await pressSubmitTwiceWhileDiagnosing((submit) => {
        expect(submit.disabled).toBe(true);
      });
    },
  );
});

describe("[本体:事業内容入力:診断の送信]診断の送信の失敗", () => {
  const failDiagnosis = (code: ApiErrorCode, message: string, status: number) =>
    server.use(http.post(API_PATHS.diagnoses, () => createErrorResponse(code, message, status)));

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: "AIを利用できないとき",
          When: SUBMIT_OPERATIONS,
          Then: `間接部門の『${AI_UNAVAILABLE_MESSAGE}』が、スクリーンリーダーへのエラーの通知として表示される`,
        },
      ],
    },
    async () => {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      failDiagnosis("ai_unavailable", AI_UNAVAILABLE_MESSAGE, 503);
      const user = await openIndirect();
      await user.click(screen.getByRole("button", { name: "診断する" }));
      expect((await screen.findByRole("alert")).textContent).toMatch(AI_UNAVAILABLE_PATTERN);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "診断の送信に、時間がかかっているとき",
          When: SUBMIT_OPERATIONS,
          Then: "間接部門の『診断しています』が、スクリーンリーダーへの状況の通知として表示される",
        },
      ],
    },
    async () => {
      const response = createDeferred();
      server.use(
        http.post(API_PATHS.diagnoses, async () => {
          await response.promise;
          return createErrorResponse("ai_unavailable", AI_UNAVAILABLE_MESSAGE, 503);
        }),
      );
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      const user = await openIndirect();
      await user.click(screen.getByRole("button", { name: "診断する" }));
      expect((await screen.findByRole("status")).textContent).toContain("診断しています");
      response.resolve();
      await screen.findByText(AI_UNAVAILABLE_PATTERN);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗", "回復確認"],
      steps: [
        {
          Given: "AIを利用できないとき",
          When: SUBMIT_OPERATIONS,
          Then: `間接部門に『${AI_UNAVAILABLE_MESSAGE}』と表示される`,
        },
        {
          Given: "AIを利用できるようになったとき",
          When: [SUBMIT],
          Then: "診断結果の『攻めの投資』の見出しが表示される",
        },
      ],
    },
    async () => {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      failDiagnosis("ai_unavailable", AI_UNAVAILABLE_MESSAGE, 503);
      const user = await openIndirect();
      await user.click(screen.getByRole("button", { name: "診断する" }));
      expect(await screen.findByText(AI_UNAVAILABLE_PATTERN)).toBeTruthy();
      server.resetHandlers();
      await user.click(screen.getByRole("button", { name: "診断する" }));
      expect(await screen.findByRole("heading", { name: "攻めの投資" })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗", "回復確認"],
      steps: [
        {
          Given: "AIを利用できないとき",
          When: SUBMIT_OPERATIONS,
          Then: `間接部門に『${AI_UNAVAILABLE_MESSAGE}』と表示される`,
        },
        {
          Given: "AIを利用できるようになったとき",
          When: [SUBMIT],
          Then: `間接部門の『${AI_UNAVAILABLE_MESSAGE}』の表示が消える`,
        },
      ],
    },
    async () => {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      failDiagnosis("ai_unavailable", AI_UNAVAILABLE_MESSAGE, 503);
      const user = await openIndirect();
      await user.click(screen.getByRole("button", { name: "診断する" }));
      expect(await screen.findByText(AI_UNAVAILABLE_PATTERN)).toBeTruthy();
      server.resetHandlers();
      await user.click(screen.getByRole("button", { name: "診断する" }));
      await screen.findByRole("heading", { name: "攻めの投資" });
      expect(screen.queryByText(AI_UNAVAILABLE_PATTERN)).toBeNull();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      steps: [
        {
          Given: "診断の送信が、全体の利用上限に達しているとき",
          When: SUBMIT_OPERATIONS,
          Then: `間接部門に『${GLOBAL_LIMIT_MESSAGE}』と表示される`,
        },
      ],
    },
    async () => {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      failDiagnosis("global_daily_limit_reached", GLOBAL_LIMIT_MESSAGE, 429);
      const user = await openIndirect();
      await user.click(screen.getByRole("button", { name: "診断する" }));
      expect(await screen.findByText(GLOBAL_LIMIT_PATTERN)).toBeTruthy();
    },
  );

  const submitRefusedCases = [
    {
      given: "AIを利用できないとき",
      viewpoints: ["外部依存の失敗"],
      code: "ai_unavailable",
      message: AI_UNAVAILABLE_MESSAGE,
      pattern: AI_UNAVAILABLE_PATTERN,
      status: 503,
    },
    {
      given: "診断の送信が、全体の利用上限に達しているとき",
      viewpoints: [],
      code: "global_daily_limit_reached",
      message: GLOBAL_LIMIT_MESSAGE,
      pattern: GLOBAL_LIMIT_PATTERN,
      status: 429,
    },
  ] as const;

  for (const row of submitRefusedCases) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: "異常系",
        観点: row.viewpoints,
        steps: [{ Given: row.given, When: SUBMIT_OPERATIONS, Then: "診断結果の『攻めの投資』の見出しは表示されない" }],
      },
      async () => {
        vi.spyOn(console, "warn").mockImplementation(() => undefined);
        failDiagnosis(row.code, row.message, row.status);
        const user = await openIndirect();
        await user.click(screen.getByRole("button", { name: "診断する" }));
        await screen.findByText(row.pattern);
        expect(screen.queryByRole("heading", { name: "攻めの投資" })).toBeNull();
      },
    );
  }
});

describe("[本体:事業内容入力:診断の送信]プロセスのつながりの読み取りの失敗", () => {
  const failProcessLinksWithLimit = () =>
    server.use(
      http.post(API_PATHS.processLinks, () =>
        createErrorResponse("client_daily_limit_reached", CLIENT_LIMIT_MESSAGE, 429),
      ),
    );
  const NO_ARROW_MESSAGE = "プロセスのつながりを読み取れなかったため、矢印なしで表示しています。";
  const NO_ARROW_PATTERN = /矢印なしで表示/;

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      steps: [
        {
          Given: "プロセスのつながりの読み取りが、接続元ごとの利用上限に達しているとき",
          When: SUBMIT_OPERATIONS,
          Then: `診断結果の貴社のプロセスに『${NO_ARROW_MESSAGE}』が表示される`,
        },
      ],
    },
    async () => {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      failProcessLinksWithLimit();
      const user = await openIndirect();
      await user.click(screen.getByRole("button", { name: "診断する" }));
      expect(await screen.findByText(NO_ARROW_PATTERN)).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      steps: [
        {
          Given: "プロセスのつながりの読み取りが、接続元ごとの利用上限に達しているとき",
          When: SUBMIT_OPERATIONS,
          Then: "診断結果の『攻めの投資』の見出しが表示される",
        },
      ],
    },
    async () => {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      failProcessLinksWithLimit();
      const user = await openIndirect();
      await user.click(screen.getByRole("button", { name: "診断する" }));
      await screen.findByText(NO_ARROW_PATTERN);
      expect(screen.getByRole("heading", { name: "攻めの投資" })).toBeTruthy();
    },
  );
});
