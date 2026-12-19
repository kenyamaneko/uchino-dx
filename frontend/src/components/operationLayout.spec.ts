import { expect, type Page, test } from "@playwright/test";
import { globalDailyLimitReachedFixture } from "../test/dailyLimitFixtures";
import type { Viewpoint } from "../test/defineCase";
import {
  ANSWER_INDIRECT_TASKS_AS_NO_ISSUE,
  HOUSE_OVERVIEW_INPUTS,
  METAL_DIVISION_ANSWERS,
  METAL_OVERVIEW_INPUTS,
  OPEN_HOME,
  OPEN_RECORD_TASK,
  OVERVIEW_NEXT,
  SELECT_INDIRECT_TASKS,
  START,
  SUBMIT,
} from "../test/diagnosisOperations";
import { buildDiagnoseResponseWithoutProposals, diagnoseResponseFixture } from "../test/fixtures";
import { defineLayoutCase } from "../test/layoutCase";
import { findElementsOutsideViewportWidth, findOverlappingElements } from "../test/layoutChecks";
import { CONTROL_SELECTOR, mockApi, seedRawSession } from "../test/layoutFixtures";
import {
  failDailyLimitStatus,
  holdDailyLimitStatus,
  omitQuestionOf,
  respondToDailyLimitStatusWith,
  waitForDailyLimitStatusCheck,
} from "../test/layoutHomeOperations";
import {
  answerIndirectTasksAsNoIssue,
  clickNext,
  completeHouseOverview,
  completeMetalDivision,
  completeMetalOverview,
  openHome,
  openRecordTask,
  openValueCreationTask,
  selectBusiness,
  selectIndirectTasks,
  startDiagnosis,
  submitDiagnosis,
} from "../test/layoutOperations";
import { WAIT_FOR_DAILY_LIMIT_STATUS } from "../test/privacyPolicyOperations";

const MAIN_SCREEN = { width: 1280, height: 800 } as const;
const WIDTH = `画面の幅が${MAIN_SCREEN.width}px`;
const RESULT_SELECTOR = "header, footer, p, ul, h2, h3, article, figure, table, ol > li span";
const GIVEN = `${WIDTH}のとき`;
const OPEN_METAL_DIVISION = [OPEN_HOME, START, ...METAL_OVERVIEW_INPUTS, OVERVIEW_NEXT] as const;
const OPEN_METAL_INDIRECT = [...OPEN_METAL_DIVISION, ...METAL_DIVISION_ANSWERS] as const;
const SUBMIT_METAL_DIAGNOSIS = [
  ...OPEN_METAL_INDIRECT,
  SELECT_INDIRECT_TASKS,
  ANSWER_INDIRECT_TASKS_AS_NO_ISSUE,
  SUBMIT,
] as const;

type Layout = {
  readonly outside: readonly string[];
  readonly overlaps: readonly string[];
};

/** 同じ画面の大きさ・同じ操作の条件のケースが、ページの起動と計測を1回で済ませるため、最初に実行したケースの計測を共有する。 */
const measurements = new Map<string, Promise<unknown>>();

function measureOnce<T>(key: string, measure: () => Promise<T>): Promise<T> {
  const measurement = (measurements.get(key) as Promise<T> | undefined) ?? measure();
  measurements.set(key, measurement);
  return measurement;
}

async function measureLayout(page: Page, selector: string = CONTROL_SELECTOR): Promise<Layout> {
  return {
    outside: await findElementsOutsideViewportWidth(page),
    overlaps: await findOverlappingElements(page, `${selector}, [role=status], [role=alert]`),
  };
}

type LayoutGroup = {
  readonly given: string;
  readonly when: readonly [string, ...string[]];
  readonly subject: string;
  readonly outcome: "正常系" | "異常系";
  readonly viewpoints?: readonly Viewpoint[];
};

function defineNoLayoutBreakCases(group: LayoutGroup, getLayout: (page: Page) => Promise<Layout>): void {
  defineLayoutCase(
    {
      種別: "部品間結合テスト",
      正常異常: group.outcome,
      観点: group.viewpoints,
      steps: [
        {
          Given: group.given,
          When: group.when,
          Then: `${group.subject}の要素は、画面の幅からはみ出さない`,
        },
      ],
    },
    async ({ page }) => {
      expect((await getLayout(page)).outside).toEqual([]);
    },
  );

  defineLayoutCase(
    {
      種別: "部品間結合テスト",
      正常異常: group.outcome,
      観点: group.viewpoints,
      steps: [
        {
          Given: group.given,
          When: group.when,
          Then: `${group.subject}の要素は、互いに重ならない`,
        },
      ],
    },
    async ({ page }) => {
      expect((await getLayout(page)).overlaps).toEqual([]);
    },
  );
}

async function openMetalDivision(page: Page, options: Parameters<typeof mockApi>[1] = {}): Promise<void> {
  await mockApi(page, options);
  await openHome(page);
  await startDiagnosis(page);
  await completeMetalOverview(page);
  await clickNext(page);
  await expect(page.getByRole("heading", { name: "事業部門" })).toBeVisible();
}

async function openMetalIndirect(page: Page): Promise<void> {
  await openMetalDivision(page);
  await completeMetalDivision(page);
}

async function submitMetalDiagnosis(page: Page, options: Parameters<typeof mockApi>[1] = {}): Promise<void> {
  await mockApi(page, options);
  await openHome(page);
  await startDiagnosis(page);
  await completeMetalOverview(page);
  await clickNext(page);
  await completeMetalDivision(page);
  await selectIndirectTasks(page);
  await answerIndirectTasksAsNoIssue(page);
  await submitDiagnosis(page);
}

test.describe("[本体:画面構成:レイアウト]パソコンの幅での操作の条件", () => {
  test.use({ viewport: MAIN_SCREEN });

  defineNoLayoutBreakCases(
    {
      given: `${WIDTH}で、保存した内容がJSONとして読めないとき`,
      when: ["ホーム画面を開く"],
      subject: "ホーム画面",
      outcome: "異常系",
      viewpoints: ["エッジケース"],
    },
    (page) =>
      measureOnce("broken-content", async () => {
        await mockApi(page);
        await seedRawSession(page, "{壊れた内容");
        await page.goto("/");
        await expect(page.getByText(/破棄しました/)).toBeVisible();
        return measureLayout(page);
      }),
  );

  defineNoLayoutBreakCases(
    {
      given: GIVEN,
      when: [OPEN_HOME, START, OVERVIEW_NEXT],
      subject: "事業概要",
      outcome: "異常系",
    },
    (page) =>
      measureOnce("overview-empty-next", async () => {
        await mockApi(page);
        await openHome(page);
        await startDiagnosis(page);
        await clickNext(page);
        await expect(page.getByText(/ビジネスを選択してください/)).toBeVisible();
        return measureLayout(page);
      }),
  );

  const measureOverviewSelection = (page: Page) =>
    measureOnce("overview-selection", async () => {
      await mockApi(page);
      await openHome(page);
      await startDiagnosis(page);
      await selectBusiness(page, "住宅建築 — 建設業");
      await expect(page.getByText(/業務の候補が表示されます/)).toBeVisible();
      const afterBusiness = await measureLayout(page);
      await page.getByRole("checkbox", { name: "元請", exact: true }).check();
      await expect(page.getByRole("checkbox", { name: "元請として請負契約を結ぶ" })).toBeVisible();
      return { afterBusiness, afterForm: await measureLayout(page) };
    });

  defineNoLayoutBreakCases(
    {
      given: GIVEN,
      when: [OPEN_HOME, START, "事業概要で、ビジネス『住宅建築 — 建設業』を選ぶ"],
      subject: "事業概要",
      outcome: "正常系",
    },
    async (page) => (await measureOverviewSelection(page)).afterBusiness,
  );

  defineNoLayoutBreakCases(
    {
      given: GIVEN,
      when: [OPEN_HOME, START, "事業概要で、ビジネス『住宅建築 — 建設業』を選ぶ", "事業概要で、受注形態『元請』を選ぶ"],
      subject: "事業概要",
      outcome: "正常系",
    },
    async (page) => (await measureOverviewSelection(page)).afterForm,
  );

  defineNoLayoutBreakCases(
    {
      given: GIVEN,
      when: [OPEN_HOME, START, ...HOUSE_OVERVIEW_INPUTS, "事業概要で、受注形態『元請』の選択を外す"],
      subject: "事業概要",
      outcome: "正常系",
    },
    (page) =>
      measureOnce("overview-discard", async () => {
        await mockApi(page);
        await openHome(page);
        await startDiagnosis(page);
        await completeHouseOverview(page);
        await page.getByRole("checkbox", { name: "元請", exact: true }).uncheck();
        await expect(page.getByText(/形態の選択を変えたため.*破棄しました/)).toBeVisible();
        return measureLayout(page);
      }),
  );

  const OPEN_FIRST_QUESTION = "事業部門で、価値創出の業務『加工方法を決定する』を開く";
  const measureDivisionQuestion = (page: Page) =>
    measureOnce("division-question", async () => {
      await openMetalDivision(page);
      await openValueCreationTask(page, "加工方法を決定する");
      const beforeAnswer = await measureLayout(page);
      await page.getByLabel("回答の選択").selectOption("わからない・特になし");
      await expect(page.getByLabel("具体的な工夫")).toHaveCount(0);
      return { beforeAnswer, afterAnswer: await measureLayout(page) };
    });

  defineNoLayoutBreakCases(
    {
      given: GIVEN,
      when: [...OPEN_METAL_DIVISION, OPEN_FIRST_QUESTION],
      subject: "事業部門",
      outcome: "正常系",
    },
    async (page) => (await measureDivisionQuestion(page)).beforeAnswer,
  );

  defineNoLayoutBreakCases(
    {
      given: GIVEN,
      when: [...OPEN_METAL_DIVISION, OPEN_FIRST_QUESTION, "事業部門で、回答の選択に『わからない・特になし』を選ぶ"],
      subject: "事業部門",
      outcome: "正常系",
    },
    async (page) => (await measureDivisionQuestion(page)).afterAnswer,
  );

  defineNoLayoutBreakCases(
    {
      given: GIVEN,
      when: [
        ...OPEN_METAL_DIVISION,
        OPEN_RECORD_TASK,
        "事業部門で、省力化の業務『加工・検査実績を記録する』の困りごとに『ある』を選ぶ",
      ],
      subject: "事業部門",
      outcome: "正常系",
    },
    (page) =>
      measureOnce("division-issue", async () => {
        await openMetalDivision(page);
        await openRecordTask(page);
        await page.getByRole("radio", { name: "ある" }).check();
        await expect(page.getByLabel("どのようなことに困っていますか？")).toBeVisible();
        return measureLayout(page);
      }),
  );

  const measureIndirectAnswer = (page: Page) =>
    measureOnce("indirect-answer", async () => {
      await openMetalIndirect(page);
      await expect(page.getByRole("heading", { name: "間接部門" })).toBeVisible();
      const beforeSelection = await measureLayout(page);
      await page.getByRole("checkbox", { name: "請求・入金確認", exact: true }).check();
      await page.getByRole("region", { name: "請求・入金確認の回答" }).getByRole("radio", { name: "ある" }).check();
      await expect(page.getByLabel("どのようなことに困っていますか？")).toBeVisible();
      return { beforeSelection, afterAnswer: await measureLayout(page) };
    });

  defineNoLayoutBreakCases(
    {
      given: GIVEN,
      when: OPEN_METAL_INDIRECT,
      subject: "間接部門",
      outcome: "正常系",
    },
    async (page) => (await measureIndirectAnswer(page)).beforeSelection,
  );

  defineNoLayoutBreakCases(
    {
      given: GIVEN,
      when: [
        ...OPEN_METAL_INDIRECT,
        "間接部門で、間接業務『請求・入金確認』を選ぶ",
        "間接部門で、間接業務『請求・入金確認』の困りごとに『ある』を選ぶ",
      ],
      subject: "間接部門",
      outcome: "正常系",
    },
    async (page) => (await measureIndirectAnswer(page)).afterAnswer,
  );

  defineNoLayoutBreakCases(
    {
      given: `${WIDTH}で、診断の送信時に AI が利用できないとき`,
      when: SUBMIT_METAL_DIAGNOSIS,
      subject: "間接部門",
      outcome: "異常系",
      viewpoints: ["外部依存の失敗"],
    },
    (page) =>
      measureOnce("diagnosis-failure", async () => {
        await submitMetalDiagnosis(page, { diagnoseStatus: 503 });
        await expect(page.getByText(/AIによる処理に失敗しました/)).toBeVisible();
        return measureLayout(page);
      }),
  );

  defineNoLayoutBreakCases(
    {
      given: `${WIDTH}で、提案が1件もないときの理由が、強みと関連する固有プロセスが無いことと、システム化が十分に進んでいて提案できることが無いことと、困りごとのある業務の人数を計算できないことのとき`,
      when: SUBMIT_METAL_DIAGNOSIS,
      subject: "診断結果",
      outcome: "正常系",
      viewpoints: ["件数・有無"],
    },
    (page) =>
      measureOnce("result-no-proposal", async () => {
        await submitMetalDiagnosis(page, {
          diagnoseResponse: buildDiagnoseResponseWithoutProposals([
            "no_related_process",
            "labor_saving_systemized",
            "labor_saving_unmeasurable",
          ]),
        });
        await expect(page.getByText(/人数を計算できませんでした/)).toBeVisible();
        return measureLayout(page, RESULT_SELECTOR);
      }),
  );

  defineNoLayoutBreakCases(
    {
      given: `${WIDTH}で、プロセスのつながりを読み取れなかったとき`,
      when: SUBMIT_METAL_DIAGNOSIS,
      subject: "診断結果",
      outcome: "異常系",
      viewpoints: ["外部依存の失敗"],
    },
    (page) =>
      measureOnce("result-links-unreadable", async () => {
        await submitMetalDiagnosis(page, { isProcessLinksFailing: true });
        await expect(page.getByText(/矢印なしで表示しています/)).toBeVisible();
        await expect(page.getByRole("img", { name: /^プロセス:/ }).locator("svg")).toBeVisible();
        return measureLayout(page, RESULT_SELECTOR);
      }),
  );

  const OPEN_HOME_AND_WAIT = [OPEN_HOME, WAIT_FOR_DAILY_LIMIT_STATUS] as const;

  defineNoLayoutBreakCases(
    {
      given: `${WIDTH}で、診断の受付状況の確認に、時間がかかっているとき`,
      when: [OPEN_HOME],
      subject: "ホーム画面",
      outcome: "正常系",
    },
    (page) =>
      measureOnce("home-status-checking", async () => {
        await mockApi(page);
        const check = await holdDailyLimitStatus(page);
        await openHome(page);
        await expect(page.getByText(/確認しています/)).toBeVisible();
        const layout = await measureLayout(page);
        check.release();
        await waitForDailyLimitStatusCheck(page);
        return layout;
      }),
  );

  const homeStatusCases = [
    {
      given: `${WIDTH}で、診断の受付状況を確認できないとき`,
      outcome: "異常系",
      viewpoints: ["外部依存の失敗"] as const,
      measurementKey: "home-status-unavailable",
      prepareStatus: (page: Page) => failDailyLimitStatus(page),
      noticePattern: /確認できませんでした/,
    },
    {
      given: `${WIDTH}で、その日の AI を呼ぶ操作の回数が、全体の利用上限にだけ達しているとき`,
      outcome: "異常系",
      viewpoints: undefined,
      measurementKey: "home-status-limit-reached",
      prepareStatus: (page: Page) => respondToDailyLimitStatusWith(page, globalDailyLimitReachedFixture),
      noticePattern: /診断の受付は上限に達しました/,
    },
  ] as const;

  for (const row of homeStatusCases) {
    defineNoLayoutBreakCases(
      {
        given: row.given,
        when: OPEN_HOME_AND_WAIT,
        subject: "ホーム画面",
        outcome: row.outcome,
        viewpoints: row.viewpoints,
      },
      (page) =>
        measureOnce(row.measurementKey, async () => {
          await mockApi(page);
          await row.prepareStatus(page);
          await openHome(page);
          await waitForDailyLimitStatusCheck(page);
          await expect(page.getByText(row.noticePattern)).toBeVisible();
          return measureLayout(page);
        }),
    );
  }

  defineNoLayoutBreakCases(
    {
      given: `${WIDTH}で、固有プロセス『加工方法を決定する』と強み『短納期』の質問が無いとき`,
      when: [
        ...OPEN_METAL_DIVISION,
        "事業部門で、価値創出の業務『工数を見積もり、納期を回答する』『設備・作業を割り当てる』の回答の選択に『わからない・特になし』を選ぶ",
        "事業部門で、省力化の業務『加工・検査実績を記録する』の困りごとに『ない』を選ぶ",
        OPEN_FIRST_QUESTION,
      ],
      subject: "事業部門",
      outcome: "異常系",
      viewpoints: ["エッジケース"],
    },
    (page) =>
      measureOnce("division-no-question", async () => {
        await mockApi(page);
        await omitQuestionOf(page, "test-process-method", "短納期");
        await openHome(page);
        await startDiagnosis(page);
        await completeMetalOverview(page);
        await clickNext(page);
        await expect(page.getByRole("heading", { name: "事業部門" })).toBeVisible();
        for (const name of ["工数を見積もり、納期を回答する", "設備・作業を割り当てる"]) {
          await page.getByRole("button", { name: `${name}、未回答` }).click();
          await page.getByLabel("回答の選択").selectOption("わからない・特になし");
        }
        await openRecordTask(page);
        await page.getByRole("radio", { name: "ない" }).check();
        await page.getByRole("button", { name: /^加工方法を決定する、/ }).click();
        await expect(page.getByText(/質問を表示できませんでした/)).toBeVisible();
        return measureLayout(page);
      }),
  );

  defineNoLayoutBreakCases(
    {
      given: `${WIDTH}で、AI が挙げた候補製品や活用案に、確認できなかったものがあるとき`,
      when: SUBMIT_METAL_DIAGNOSIS,
      subject: "診断結果",
      outcome: "異常系",
      viewpoints: ["外部依存の失敗"],
    },
    (page) =>
      measureOnce("result-excluded-notice", async () => {
        await submitMetalDiagnosis(page, {
          diagnoseResponse: { ...diagnoseResponseFixture, hasExcludedCandidatesOrIdeas: true },
        });
        await expect(page.getByText(/確認できなかった一部/)).toBeVisible();
        await expect(page.getByRole("img", { name: /^プロセス:/ }).locator("svg")).toBeVisible();
        return measureLayout(page, RESULT_SELECTOR);
      }),
  );
});
