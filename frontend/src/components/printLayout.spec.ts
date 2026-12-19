import { expect, type Page, test } from "@playwright/test";
import { OPEN_HOME, OPEN_RESULT } from "../test/diagnosisOperations";
import { diagnoseResponseFixture } from "../test/fixtures";
import { defineLayoutCase } from "../test/layoutCase";
import { mockApi } from "../test/layoutFixtures";
import {
  answerIndirectTasksAsNoIssue,
  clickNext,
  completeMetalDivision,
  completeMetalOverview,
  openHome,
  selectIndirectTasks,
  startDiagnosis,
  submitDiagnosis,
} from "../test/layoutOperations";

type PrintContent = "short" | "long";

async function openResultForPrint(page: Page, content: PrintContent): Promise<void> {
  const response = content === "short" ? { ...diagnoseResponseFixture, utilizationIdeas: [] } : diagnoseResponseFixture;
  await mockApi(page, { diagnoseResponse: response });
  await openHome(page);
  await startDiagnosis(page);
  await completeMetalOverview(page);
  await clickNext(page);
  await completeMetalDivision(page);
  await selectIndirectTasks(page);
  await answerIndirectTasksAsNoIssue(page);
  await submitDiagnosis(page);
  await expect(page.getByRole("figure", { name: /^プロセスのつながり \d+本$/ })).toBeVisible();
  await page.emulateMedia({ media: "print" });
}

/** PDF の本文は圧縮されていて読めないため、本文を読まずに、ページの数だけを数える。 */
function countPdfPages(pdf: Buffer): number {
  return (pdf.toString("latin1").match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length;
}

/** 画面上の位置は用紙の区切りが入らない連続した面での位置なので、ページが用紙の先頭から始まるかは、ページを1つだけ残した PDF の枚数で確かめる。 */
async function countPdfPagesOfEachRegion(page: Page): Promise<number[]> {
  const regions = await page.getByRole("region").elementHandles();
  const counts: number[] = [];
  for (const kept of regions) {
    await page.evaluate(
      ([shown, all]) => {
        for (const region of all as HTMLElement[]) region.style.display = region === shown ? "" : "none";
      },
      [kept, regions] as const,
    );
    counts.push(countPdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: true })));
  }
  await page.evaluate((all) => {
    for (const region of all as HTMLElement[]) region.style.display = "";
  }, regions);
  return counts;
}

type PrintMeasurement = {
  readonly isPdfButtonVisible: boolean;
  readonly isInquiryLinkVisible: boolean;
  readonly isNewDiagnosisButtonVisible: boolean;
  readonly isOffenseHeadingVisible: boolean;
  readonly isProcessHeadingVisible: boolean;
  readonly isIndirectHeadingVisible: boolean;
  readonly pdfPageCount: number;
  readonly pdfPageCountOfEachRegion: readonly number[];
  readonly pageHeadings: readonly (readonly string[])[];
};

/** 同じ条件のケースが、ページの起動と計測を1回で済ませるため、条件ごとに最初に実行したケースの計測を共有する。 */
const printMeasurements = new Map<PrintContent, Promise<PrintMeasurement>>();

async function takePrintMeasurement(page: Page, content: PrintContent): Promise<PrintMeasurement> {
  await openResultForPrint(page, content);
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  const pageHeadings: string[][] = [];
  for (const region of await page.getByRole("region").all()) {
    pageHeadings.push(await region.getByRole("heading", { level: 2 }).allTextContents());
  }
  return {
    isPdfButtonVisible: await page.getByRole("button", { name: "PDF出力" }).isVisible(),
    isInquiryLinkVisible: await page.getByRole("link", { name: "問い合わせ" }).isVisible(),
    isNewDiagnosisButtonVisible: await page.getByRole("button", { name: "新しい診断を始める" }).isVisible(),
    isOffenseHeadingVisible: await page.getByRole("heading", { name: "攻めの投資" }).isVisible(),
    isProcessHeadingVisible: await page.getByRole("heading", { name: "貴社のプロセス" }).isVisible(),
    isIndirectHeadingVisible: await page.getByRole("heading", { name: "間接部門", level: 2 }).isVisible(),
    pdfPageCount: countPdfPages(pdf),
    pdfPageCountOfEachRegion: await countPdfPagesOfEachRegion(page),
    pageHeadings,
  };
}

function measurePrint(page: Page, content: PrintContent = "short"): Promise<PrintMeasurement> {
  const measurement = printMeasurements.get(content) ?? takePrintMeasurement(page, content);
  printMeasurements.set(content, measurement);
  return measurement;
}

const PDF_GIVEN = "診断結果に、攻めの投資の提案が1件、守りの投資の提案が1件あり、活用案が無いとき";
const PDF_GIVEN_WITH_IDEAS = "診断結果に、攻めの投資の提案が1件、守りの投資の提案が1件あり、活用案が1件あるとき";
const PRINT_RESULT = "診断結果画面を、印刷用の表示にして PDF に書き出す";
const OPEN_RESULT_AND_PRINT = [OPEN_HOME, ...OPEN_RESULT, PRINT_RESULT] as const;
const EACH_PAGE_STARTS_ON_NEW_SHEET = "診断結果の3つのページは、それぞれ別の用紙の先頭から始まる";

test.describe("[本体:画面構成:要素の配置]印刷用の表示の要素", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  defineLayoutCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [{ When: OPEN_RESULT_AND_PRINT, Then: "『PDF出力』ボタンは表示されない" }],
    },
    async ({ page }) => {
      expect((await measurePrint(page)).isPdfButtonVisible).toBe(false);
    },
  );

  defineLayoutCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [{ When: OPEN_RESULT_AND_PRINT, Then: "『問い合わせ』リンクは表示されない" }],
    },
    async ({ page }) => {
      expect((await measurePrint(page)).isInquiryLinkVisible).toBe(false);
    },
  );

  defineLayoutCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [{ When: OPEN_RESULT_AND_PRINT, Then: "『新しい診断を始める』ボタンは表示されない" }],
    },
    async ({ page }) => {
      expect((await measurePrint(page)).isNewDiagnosisButtonVisible).toBe(false);
    },
  );

  defineLayoutCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [{ When: OPEN_RESULT_AND_PRINT, Then: "『攻めの投資』の見出しが表示される" }],
    },
    async ({ page }) => {
      expect((await measurePrint(page)).isOffenseHeadingVisible).toBe(true);
    },
  );

  defineLayoutCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [{ When: OPEN_RESULT_AND_PRINT, Then: "『貴社のプロセス』の見出しが表示される" }],
    },
    async ({ page }) => {
      expect((await measurePrint(page)).isProcessHeadingVisible).toBe(true);
    },
  );

  defineLayoutCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [{ When: OPEN_RESULT_AND_PRINT, Then: "『間接部門』の見出しが表示される" }],
    },
    async ({ page }) => {
      expect((await measurePrint(page)).isIndirectHeadingVisible).toBe(true);
    },
  );
});

test.describe("[本体:画面構成:レイアウト]印刷時のページの区切り", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  defineLayoutCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [{ Given: PDF_GIVEN, When: OPEN_RESULT_AND_PRINT, Then: "出力は用紙3枚以上になる" }],
    },
    async ({ page }) => {
      expect((await measurePrint(page)).pdfPageCount).toBeGreaterThanOrEqual(3);
    },
  );

  defineLayoutCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [{ Given: PDF_GIVEN_WITH_IDEAS, When: OPEN_RESULT_AND_PRINT, Then: "出力は用紙3枚を超える" }],
    },
    async ({ page }) => {
      expect((await measurePrint(page, "long")).pdfPageCount).toBeGreaterThan(3);
    },
  );

  const eachPageRows = [
    { given: PDF_GIVEN, content: "short" },
    { given: PDF_GIVEN_WITH_IDEAS, content: "long" },
  ] as const;
  for (const { given, content } of eachPageRows) {
    defineLayoutCase(
      {
        種別: "部品間結合テスト",
        正常異常: "正常系",
        steps: [{ Given: given, When: OPEN_RESULT_AND_PRINT, Then: EACH_PAGE_STARTS_ON_NEW_SHEET }],
      },
      async ({ page }) => {
        const { pdfPageCount, pdfPageCountOfEachRegion } = await measurePrint(page, content);
        expect(pdfPageCount).toBe(pdfPageCountOfEachRegion.reduce((sum, count) => sum + count, 0));
      },
    );
  }

  const pageHeadingRows = [
    { pageNumber: 1, heading: "攻めの投資" },
    { pageNumber: 1, heading: "守りの投資" },
    { pageNumber: 2, heading: "貴社のプロセス" },
    { pageNumber: 3, heading: "間接部門" },
  ] as const;
  for (const { pageNumber, heading } of pageHeadingRows) {
    defineLayoutCase(
      {
        種別: "部品間結合テスト",
        正常異常: "正常系",
        steps: [
          {
            Given: PDF_GIVEN,
            When: OPEN_RESULT_AND_PRINT,
            Then: `${pageNumber}ページ目に、『${heading}』の見出しが入る`,
          },
        ],
      },
      async ({ page }) => {
        expect((await measurePrint(page)).pageHeadings[pageNumber - 1]).toContain(heading);
      },
    );
  }
});
