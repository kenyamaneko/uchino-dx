import { expect, type Page, test } from "@playwright/test";
import {
  ANSWER_INDIRECT_TASKS_AS_NO_ISSUE,
  HOUSE_OVERVIEW_INPUTS,
  METAL_DIVISION_ANSWERS,
  METAL_OVERVIEW_INPUTS,
  OPEN_HOME,
  OPEN_RECORD_TASK,
  OPEN_RESULT,
  OVERVIEW_NEXT,
  SELECT_INDIRECT_TASKS,
  START,
  SUBMIT,
} from "../test/diagnosisOperations";
import { defineLayoutCase } from "../test/layoutCase";
import { findElementsOutsideViewportWidth, findOverlappingElements } from "../test/layoutChecks";
import { CONTROL_SELECTOR, mockApi } from "../test/layoutFixtures";
import { openPrivacyPolicy } from "../test/layoutHomeOperations";
import {
  answerIndirectTasksAsNoIssue,
  clickNext,
  completeHouseOverview,
  completeMetalDivision,
  completeMetalOverview,
  openHome,
  openRecordTask,
  selectIndirectTasks,
  startDiagnosis,
  submitDiagnosis,
} from "../test/layoutOperations";
import { OPEN_PRIVACY_POLICY_FROM_HOME } from "../test/privacyPolicyOperations";

const SCREEN_SIZES = [
  { name: "パソコン", width: 1280, height: 800 },
  { name: "タブレット", width: 768, height: 1024 },
  { name: "スマートフォン", width: 375, height: 667 },
] as const;

const RESULT_OVERLAP_SELECTORS = ["header, footer, p, ul, h2, h3, article, figure, table", "ol > li span"] as const;
const PRIVACY_POLICY_OVERLAP_SELECTOR = "section, h1, h2, p, ul, li, a, button";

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

async function measureLayout(page: Page, selectors: readonly string[]): Promise<Layout> {
  const overlaps: string[] = [];
  for (const selector of selectors) overlaps.push(...(await findOverlappingElements(page, selector)));
  return { outside: await findElementsOutsideViewportWidth(page), overlaps };
}

type HouseFlowLayouts = { readonly home: Layout; readonly overview: Layout };
type MetalFlowLayouts = { readonly division: Layout; readonly indirect: Layout; readonly result: Layout };

async function measureHouseFlow(page: Page): Promise<HouseFlowLayouts> {
  await mockApi(page);
  await openHome(page);
  const home = await measureLayout(page, [CONTROL_SELECTOR]);
  await startDiagnosis(page);
  await completeHouseOverview(page);
  await expect(page.getByRole("checkbox", { name: "元請として請負契約を結ぶ" })).toBeChecked();
  return { home, overview: await measureLayout(page, [CONTROL_SELECTOR]) };
}

async function measureMetalFlow(page: Page): Promise<MetalFlowLayouts> {
  await mockApi(page);
  await openHome(page);
  await startDiagnosis(page);
  await completeMetalOverview(page);
  await clickNext(page);
  await expect(page.getByRole("heading", { name: "事業部門" })).toBeVisible();
  await openRecordTask(page);
  const division = await measureLayout(page, [CONTROL_SELECTOR]);
  await completeMetalDivision(page);
  await selectIndirectTasks(page);
  const indirect = await measureLayout(page, [CONTROL_SELECTOR]);
  await answerIndirectTasksAsNoIssue(page);
  await submitDiagnosis(page);
  await expect(page.getByRole("img", { name: /^プロセス:/ }).locator("svg")).toBeVisible();
  await expect(page.getByRole("figure", { name: /^プロセスのつながり \d+本$/ })).toBeVisible();
  return { division, indirect, result: await measureLayout(page, RESULT_OVERLAP_SELECTORS) };
}

type LayoutGroup = {
  readonly given: string;
  readonly when: readonly [string, ...string[]];
  readonly subject: string;
};

function defineNoLayoutBreakCases(group: LayoutGroup, getLayout: (page: Page) => Promise<Layout>): void {
  defineLayoutCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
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
      正常異常: "正常系",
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

const OPEN_METAL_OVERVIEW = [OPEN_HOME, START, ...METAL_OVERVIEW_INPUTS, OVERVIEW_NEXT] as const;

for (const size of SCREEN_SIZES) {
  const given = `画面の幅が${size.width}pxのとき`;
  const measureHouse = (page: Page) => measureOnce(`${size.name}:house`, () => measureHouseFlow(page));
  const measureMetal = (page: Page) => measureOnce(`${size.name}:metal`, () => measureMetalFlow(page));

  test.describe(`[本体:画面構成:レイアウト]${size.name}の画面`, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    defineNoLayoutBreakCases(
      { given, when: [OPEN_HOME], subject: "ホーム画面" },
      async (page) => (await measureHouse(page)).home,
    );

    defineNoLayoutBreakCases(
      { given, when: [OPEN_HOME, START, ...HOUSE_OVERVIEW_INPUTS], subject: "事業概要" },
      async (page) => (await measureHouse(page)).overview,
    );

    defineNoLayoutBreakCases(
      { given, when: [...OPEN_METAL_OVERVIEW, OPEN_RECORD_TASK], subject: "事業部門" },
      async (page) => (await measureMetal(page)).division,
    );

    defineNoLayoutBreakCases(
      {
        given,
        when: [
          OPEN_HOME,
          START,
          ...METAL_OVERVIEW_INPUTS,
          OVERVIEW_NEXT,
          ...METAL_DIVISION_ANSWERS,
          SELECT_INDIRECT_TASKS,
        ],
        subject: "間接部門",
      },
      async (page) => (await measureMetal(page)).indirect,
    );

    defineNoLayoutBreakCases(
      {
        given,
        when: [
          OPEN_HOME,
          START,
          ...METAL_OVERVIEW_INPUTS,
          OVERVIEW_NEXT,
          ...METAL_DIVISION_ANSWERS,
          SELECT_INDIRECT_TASKS,
          ANSWER_INDIRECT_TASKS_AS_NO_ISSUE,
          SUBMIT,
        ],
        subject: "診断結果",
      },
      async (page) => (await measureMetal(page)).result,
    );

    defineNoLayoutBreakCases(
      { given, when: OPEN_PRIVACY_POLICY_FROM_HOME, subject: "プライバシーポリシー画面" },
      (page) =>
        measureOnce(`${size.name}:privacy`, async () => {
          await mockApi(page);
          await openHome(page);
          await openPrivacyPolicy(page);
          return measureLayout(page, [PRIVACY_POLICY_OVERLAP_SELECTOR]);
        }),
    );
  });
}

test.describe("[本体:IT導入提案:診断結果レポート]プロセス図のつながりの矢印", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  defineLayoutCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given:
            "プロセスのつながりが、診断で回答した4件の固有プロセスを順につなぐ3組と、診断で回答していない固有プロセスが終点の1組のとき",
          When: [OPEN_HOME, ...OPEN_RESULT],
          Then: "診断結果の2ページ目のプロセス図に、プロセスのつながりの矢印が3本描かれる",
        },
      ],
    },
    async ({ page }) => {
      await mockApi(page);
      await openHome(page);
      await startDiagnosis(page);
      await completeMetalOverview(page);
      await clickNext(page);
      await completeMetalDivision(page);
      await selectIndirectTasks(page);
      await answerIndirectTasksAsNoIssue(page);
      await submitDiagnosis(page);
      await expect(page.getByRole("figure", { name: "プロセスのつながり 3本", exact: true })).toBeVisible();
    },
  );
});
