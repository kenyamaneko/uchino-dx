import { screen, within } from "@testing-library/react";
import { describe, expect, vi } from "vitest";
import { defineCase } from "../../test/defineCase";
import { INDIRECT_TASK_NAMES, OPEN_RESULT, OPEN_RESULT_WITHOUT_INDIRECT_TASKS } from "../../test/diagnosisOperations";
import { createFakePrinter } from "../../test/fakePrinter";
import {
  buildDiagnoseResponseWithoutProposals,
  diagnoseResponseFixture,
  diagnoseResponseWithoutIndirectTaskFixture,
} from "../../test/fixtures";
import { submitMetalDiagnosis } from "../../test/inputOperations";
import { failProcessLinksReading, respondToDiagnosesWith } from "../../test/mockServer";
import { START_NEW_DIAGNOSIS } from "../../test/privacyPolicyOperations";
import { renderApp } from "../../test/renderApp";

const PRINT = "診断結果画面で、『PDF出力』を押す";
const NO_PROPOSAL_NOTICE = "今回の回答では、提案の対象になる業務はありませんでした。";
const NO_ARROW_NOTICE = "プロセスのつながりを読み取れなかったため、矢印なしで表示しています。";
const NO_PROPOSAL_REASON_LIST_GIVEN = "提案が1件もないときの理由が";
const INVOICE_PROPOSAL = "守りの投資の提案が『請求・入金確認』";
const INVOICE_CANDIDATES = "候補製品が『テスト債権管理クラウド』『テスト請求クラウド』";
const PROPOSALS_EXIST_GIVEN = "提案が1件以上あるとき";
const NO_PROPOSAL_NOTICE_PATTERN = /対象になる業務はありませんでした/;
const NO_ARROW_NOTICE_PATTERN = /矢印なしで表示/;

async function openResult(
  options: {
    readonly indirectTaskNames?: readonly string[];
    readonly printer?: ReturnType<typeof createFakePrinter>;
  } = {},
) {
  const { user } = renderApp(options.printer);
  await submitMetalDiagnosis(user, options.indirectTaskNames ?? INDIRECT_TASK_NAMES);
  await screen.findByRole("heading", { name: "貴社のプロセス" });
  return user;
}

function findInvoiceCard(): HTMLElement {
  return screen.getByRole("heading", { name: "請求・入金確認" }).closest("article") as HTMLElement;
}

function findCardRow(card: HTMLElement, label: string): HTMLElement {
  return within(card).getByText(label).parentElement as HTMLElement;
}

describe("[本体:画面構成:要素の配置]診断結果画面の要素", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [{ When: OPEN_RESULT, Then: "診断結果画面に『PDF出力』ボタンが表示される" }],
    },
    async () => {
      await openResult();
      expect(screen.getByRole("button", { name: "PDF出力" })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [{ When: OPEN_RESULT, Then: "診断結果画面に『問い合わせ』リンクが表示される" }],
    },
    async () => {
      await openResult();
      expect(screen.getByRole("link", { name: "問い合わせ" })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [{ When: OPEN_RESULT, Then: "診断結果画面に『新しい診断を始める』ボタンが表示される" }],
    },
    async () => {
      await openResult();
      expect(screen.getByRole("button", { name: "新しい診断を始める" })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: OPEN_RESULT,
          Then: "診断結果画面に、見出し『貴社のプロセス』が表示される",
        },
      ],
    },
    async () => {
      await openResult();
      expect(screen.getByRole("heading", { name: "貴社のプロセス" })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: OPEN_RESULT,
          Then: "診断結果画面に、アプリの題名『で、結局うちのDXは何をすればいいんですか？』が最上位の見出しとして表示される",
        },
      ],
    },
    async () => {
      await openResult();
      expect(screen.getByRole("heading", { level: 1, name: /結局うちのDXは/ })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: OPEN_RESULT,
          Then: "診断結果画面の最上位の見出しは1つだけ表示される",
        },
      ],
    },
    async () => {
      await openResult();
      expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "攻めの投資の提案が『工数を見積もり、納期を回答する』のとき",
          When: OPEN_RESULT,
          Then: "診断結果の1ページ目の提案の見出し『工数を見積もり、納期を回答する』は、レベル3の見出しとして表示される",
        },
      ],
    },
    async () => {
      await openResult();
      expect(screen.getByRole("heading", { level: 3, name: "工数を見積もり、納期を回答する" })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: OPEN_RESULT,
          Then: "診断結果画面の表の列は『プロセス』『自社の強み』『システム化状況』になる",
        },
      ],
    },
    async () => {
      await openResult();
      const headers = screen.getAllByRole("columnheader").map((header) => header.textContent);
      expect(headers).toEqual(["プロセス", "自社の強み", "システム化状況"]);
    },
  );

  const headingRows = [
    { level: 2, name: "攻めの投資" },
    { level: 2, name: "守りの投資" },
    { level: 2, name: "導入後に広げられる使い方" },
    { level: 2, name: "間接部門" },
    { level: 3, name: "強みとシステム化状況" },
  ] as const;
  for (const row of headingRows) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: "正常系",
        steps: [{ When: OPEN_RESULT, Then: `診断結果画面に、レベル${row.level}の見出し『${row.name}』が表示される` }],
      },
      async () => {
        await openResult();
        expect(screen.getByRole("heading", { level: row.level, name: row.name })).toBeTruthy();
      },
    );
  }

  for (const label of ["何をすべきか", "実装方法", "理由", "メリット"]) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: "正常系",
        steps: [{ When: OPEN_RESULT, Then: `診断結果画面の提案に、項目名『${label}』が表示される` }],
      },
      async () => {
        await openResult();
        expect(screen.getAllByText(label, { selector: "dt" }).length).toBeGreaterThan(0);
      },
    );
  }

  for (const pageNumber of [1, 2, 3]) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: "正常系",
        steps: [{ When: OPEN_RESULT, Then: `診断結果画面に、ページ番号『${pageNumber}ページ目』が表示される` }],
      },
      async () => {
        await openResult();
        expect(screen.getByText(`${pageNumber}ページ目`)).toBeTruthy();
      },
    );
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [{ When: OPEN_RESULT, Then: "診断結果画面の提案に、『比較する製品』が表示される" }],
    },
    async () => {
      await openResult();
      expect(screen.getAllByText("比較する製品").length).toBeGreaterThan(0);
    },
  );
});

describe("[本体:IT導入提案:診断結果レポート]提案の要約の表示", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: PROPOSALS_EXIST_GIVEN,
          When: OPEN_RESULT,
          Then: "診断結果の1ページ目に『貴社がやるべきDXは』が表示される",
        },
      ],
    },
    async () => {
      await openResult();
      const page = screen.getByRole("region", { name: "攻めの投資、守りの投資" });
      expect(within(page).getByText("貴社がやるべきDXは")).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "攻めの投資の提案の要点が『短納期で対応できる強みを伸ばすこと』のとき",
          When: OPEN_RESULT,
          Then: "診断結果の1ページ目に、攻めの投資の提案の要点『短納期で対応できる強みを伸ばすこと』が、かぎ括弧で囲まれて表示される",
        },
      ],
    },
    async () => {
      await openResult();
      const page = screen.getByRole("region", { name: "攻めの投資、守りの投資" });
      expect(within(page).getByText("「短納期で対応できる強みを伸ばすこと」")).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "守りの投資の提案の要点が『入金確認にかかる手間を減らすこと』のとき",
          When: OPEN_RESULT,
          Then: "診断結果の1ページ目に、守りの投資の提案の要点『入金確認にかかる手間を減らすこと』が、かぎ括弧で囲まれて表示される",
        },
      ],
    },
    async () => {
      await openResult();
      const page = screen.getByRole("region", { name: "攻めの投資、守りの投資" });
      expect(within(page).getByText("「入金確認にかかる手間を減らすこと」")).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: PROPOSALS_EXIST_GIVEN,
          When: OPEN_RESULT,
          Then: "診断結果の1ページ目に『です！』が表示される",
        },
      ],
    },
    async () => {
      await openResult();
      const page = screen.getByRole("region", { name: "攻めの投資、守りの投資" });
      expect(within(page).getByText("です！")).toBeTruthy();
    },
  );
});

describe("[本体:IT導入提案:診断結果レポート]提案の内容の表示", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "攻めの投資の提案が『工数を見積もり、納期を回答する』のとき",
          When: OPEN_RESULT,
          Then: "診断結果の1ページ目の『攻めの投資』の下の提案の見出しは『工数を見積もり、納期を回答する』になる",
        },
      ],
    },
    async () => {
      await openResult();
      const offenseInvestment = screen.getByRole("heading", { name: "攻めの投資" }).closest("section");
      expect(
        within(offenseInvestment as HTMLElement).getByRole("heading", { name: "工数を見積もり、納期を回答する" }),
      ).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: `${INVOICE_PROPOSAL}のとき`,
          When: OPEN_RESULT,
          Then: "診断結果の1ページ目の『守りの投資』の下の提案の見出しは『請求・入金確認』になる",
        },
      ],
    },
    async () => {
      await openResult();
      const defenseInvestment = screen.getByRole("heading", { name: "守りの投資" }).closest("section");
      expect(within(defenseInvestment as HTMLElement).getByRole("heading", { name: "請求・入金確認" })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: `${INVOICE_PROPOSAL}で、『何をすべきか』が『請求書と銀行の入金明細を照合できる製品を導入します。』のとき`,
          When: OPEN_RESULT,
          Then: "診断結果の1ページ目の『請求・入金確認』の提案の『何をすべきか』に、『請求書と銀行の入金明細を照合できる製品を導入します。』が表示される",
        },
      ],
    },
    async () => {
      await openResult();
      const row = findCardRow(findInvoiceCard(), "何をすべきか");
      expect(within(row).getByText("請求書と銀行の入金明細を照合できる製品を導入します。")).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: `${INVOICE_PROPOSAL}で、『実装方法』が『パッケージ製品の導入』のとき`,
          When: OPEN_RESULT,
          Then: "診断結果の1ページ目の『請求・入金確認』の提案の『実装方法』に、『パッケージ製品の導入』が表示される",
        },
      ],
    },
    async () => {
      await openResult();
      const row = findCardRow(findInvoiceCard(), "実装方法");
      expect(within(row).getByText("パッケージ製品の導入")).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: `${INVOICE_PROPOSAL}で、『理由』が『入金確認に、毎月かなりの手間がかかっています。』のとき`,
          When: OPEN_RESULT,
          Then: "診断結果の1ページ目の『請求・入金確認』の提案の『理由』に、『入金確認に、毎月かなりの手間がかかっています。』が表示される",
        },
      ],
    },
    async () => {
      await openResult();
      const row = findCardRow(findInvoiceCard(), "理由");
      expect(within(row).getByText("入金確認に、毎月かなりの手間がかかっています。")).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: `${INVOICE_PROPOSAL}で、『メリット』が『自動で照合できる分は任せ、金額の違いや未入金の確認に時間を使えます。』のとき`,
          When: OPEN_RESULT,
          Then: "診断結果の1ページ目の『請求・入金確認』の提案の『メリット』に、『自動で照合できる分は任せ、金額の違いや未入金の確認に時間を使えます。』が表示される",
        },
      ],
    },
    async () => {
      await openResult();
      const row = findCardRow(findInvoiceCard(), "メリット");
      expect(
        within(row).getByText("自動で照合できる分は任せ、金額の違いや未入金の確認に時間を使えます。"),
      ).toBeTruthy();
    },
  );
});

describe("[本体:IT導入提案:診断結果レポート]比較する製品の表示", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: `${INVOICE_PROPOSAL}で、${INVOICE_CANDIDATES}のとき`,
          When: OPEN_RESULT,
          Then: "診断結果の1ページ目の『請求・入金確認』の提案の『比較する製品』の枠に、製品名『テスト債権管理クラウド』『テスト請求クラウド』が表示される",
        },
      ],
    },
    async () => {
      await openResult();
      const box = within(findInvoiceCard()).getByText("比較する製品").parentElement as HTMLElement;
      expect(
        within(box)
          .getAllByRole("link")
          .map((link) => link.textContent),
      ).toEqual(["テスト債権管理クラウド", "テスト請求クラウド"]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: `${INVOICE_PROPOSAL}で、${INVOICE_CANDIDATES}、確認事項が『今使っている請求ソフトや銀行の明細を取り込めるか確認します。』のとき`,
          When: OPEN_RESULT,
          Then: "診断結果の1ページ目の『請求・入金確認』の提案の『比較する製品』の枠に、確認事項『今使っている請求ソフトや銀行の明細を取り込めるか確認します。』が表示される",
        },
      ],
    },
    async () => {
      await openResult();
      const box = within(findInvoiceCard()).getByText("比較する製品").parentElement as HTMLElement;
      expect(within(box).getByText("今使っている請求ソフトや銀行の明細を取り込めるか確認します。")).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: "攻めの投資の提案が『工数を見積もり、納期を回答する』で、候補製品が無いとき",
          When: OPEN_RESULT,
          Then: "診断結果の1ページ目の『工数を見積もり、納期を回答する』の提案に『比較する製品』の枠は表示されない",
        },
      ],
    },
    async () => {
      await openResult();
      const card = screen
        .getByRole("heading", { name: "工数を見積もり、納期を回答する", level: 3 })
        .closest("article") as HTMLElement;
      expect(within(card).queryByText("比較する製品")).toBeNull();
    },
  );
});

describe("[本体:IT導入提案:診断結果レポート]導入後に広げられる使い方の表示", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given:
            "提案した製品『テスト債権管理クラウド』を、提案の対象でない業務『加工・検査実績を記録する』にも使う活用案が『実績の記録にも同じ製品を使えます。』のとき",
          When: OPEN_RESULT,
          Then: "診断結果の1ページ目の『導入後に広げられる使い方』に、活用案『実績の記録にも同じ製品を使えます。』が表示される",
        },
      ],
    },
    async () => {
      await openResult();
      const section = screen
        .getByRole("heading", { name: "導入後に広げられる使い方" })
        .closest("section") as HTMLElement;
      expect(within(section).getByText("実績の記録にも同じ製品を使えます。")).toBeTruthy();
    },
  );
});

describe("[本体:IT導入提案:診断結果レポート]提案が1件もないときの理由の表示", () => {
  const openResultWithNoRelatedProcessOnly = () => {
    respondToDiagnosesWith(buildDiagnoseResponseWithoutProposals(["no_related_process"]));
    return openResult();
  };
  const noRelatedProcessGiven = `${NO_PROPOSAL_REASON_LIST_GIVEN}、強みと関連する固有プロセスが無いことだけのとき`;

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: noRelatedProcessGiven,
          When: OPEN_RESULT,
          Then: "診断結果の1ページ目に、理由として『強みと関連するプロセスを見つけられませんでした。』だけが表示される",
        },
      ],
    },
    async () => {
      await openResultWithNoRelatedProcessOnly();
      const page = screen.getByRole("region", { name: "攻めの投資、守りの投資" });
      const reasons = within(page)
        .getAllByRole("listitem")
        .map((item) => item.textContent);
      expect(reasons).toHaveLength(1);
      expect(reasons[0]).toMatch(/関連するプロセスを見つけられませんでした/);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: noRelatedProcessGiven,
          When: OPEN_RESULT,
          Then: "診断結果の『攻めの投資』の見出しは表示されない",
        },
      ],
    },
    async () => {
      await openResultWithNoRelatedProcessOnly();
      expect(screen.queryByRole("heading", { name: "攻めの投資" })).toBeNull();
    },
  );

  const openResultWithThreeReasons = () => {
    respondToDiagnosesWith(
      buildDiagnoseResponseWithoutProposals([
        "no_related_process",
        "labor_saving_systemized",
        "labor_saving_unmeasurable",
      ]),
    );
    return openResult();
  };
  const threeReasonsGiven = `${NO_PROPOSAL_REASON_LIST_GIVEN}、強みと関連する固有プロセスが無いことと、システム化が十分に進んでいて提案できることが無いことと、困りごとのある業務の人数を計算できないことのとき`;

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: threeReasonsGiven,
          When: OPEN_RESULT,
          Then: "診断結果の1ページ目に、理由として『強みと関連するプロセスを見つけられませんでした。』『システム化が十分に進んでいて、提案できることがありませんでした。』『困りごとのある業務は、人数を計算できませんでした。』が、上から順に表示される",
        },
      ],
    },
    async () => {
      await openResultWithThreeReasons();
      const page = screen.getByRole("region", { name: "攻めの投資、守りの投資" });
      const reasons = within(page)
        .getAllByRole("listitem")
        .map((item) => item.textContent);
      expect(reasons).toHaveLength(3);
      expect(reasons[0]).toMatch(/関連するプロセスを見つけられませんでした/);
      expect(reasons[1]).toMatch(/システム化が十分に進んでいて/);
      expect(reasons[2]).toMatch(/人数を計算できませんでした/);
    },
  );

  const openResultWithoutReasons = () => {
    respondToDiagnosesWith(buildDiagnoseResponseWithoutProposals([]));
    return openResult();
  };

  const noProposalNoticeCases = [
    {
      given: noRelatedProcessGiven,
      outcome: "正常系",
      viewpoints: ["件数・有無"],
      open: openResultWithNoRelatedProcessOnly,
    },
    {
      given: threeReasonsGiven,
      outcome: "正常系",
      viewpoints: ["件数・有無"],
      open: openResultWithThreeReasons,
    },
    {
      given: `${NO_PROPOSAL_REASON_LIST_GIVEN}0件のとき`,
      outcome: "異常系",
      viewpoints: ["エッジケース", "件数・有無"],
      open: openResultWithoutReasons,
    },
  ] as const;

  for (const row of noProposalNoticeCases) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: row.outcome,
        観点: row.viewpoints,
        steps: [
          {
            Given: row.given,
            When: OPEN_RESULT,
            Then: `診断結果の1ページ目に『${NO_PROPOSAL_NOTICE}』が表示される`,
          },
        ],
      },
      async () => {
        await row.open();
        const page = screen.getByRole("region", { name: "攻めの投資、守りの投資" });
        expect(within(page).getByText(NO_PROPOSAL_NOTICE_PATTERN)).toBeTruthy();
      },
    );
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["エッジケース", "件数・有無"],
      steps: [
        {
          Given: `${NO_PROPOSAL_REASON_LIST_GIVEN}0件のとき`,
          When: OPEN_RESULT,
          Then: "診断結果の1ページ目に、理由の文は1件も表示されない",
        },
      ],
    },
    async () => {
      await openResultWithoutReasons();
      const page = screen.getByRole("region", { name: "攻めの投資、守りの投資" });
      expect(within(page).queryAllByRole("listitem")).toEqual([]);
    },
  );
});

describe("[本体:IT導入提案:診断結果レポート]プロセス図の説明", () => {
  const LINKS_GIVEN =
    "プロセスのつながりが、『加工方法を決定する』から『工数を見積もり、納期を回答する』、『工数を見積もり、納期を回答する』から『設備・作業を割り当てる』、『設備・作業を割り当てる』から『加工・検査実績を記録する』、『加工・検査実績を記録する』から診断で回答していない固有プロセスのとき";

  async function readDiagramDescription(): Promise<string[]> {
    await openResult();
    const diagram = await screen.findByRole("img", { name: /^プロセス: 加工方法を決定する/ });
    return (diagram.getAttribute("aria-label") ?? "").split("。");
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: OPEN_RESULT,
          Then: "診断結果の2ページ目のプロセス図の説明に、『プロセス: 加工方法を決定する、工数を見積もり、納期を回答する、設備・作業を割り当てる、加工・検査実績を記録する』が載る",
        },
      ],
    },
    async () => {
      const [processes] = await readDiagramDescription();
      expect(processes).toBe(
        "プロセス: 加工方法を決定する、工数を見積もり、納期を回答する、設備・作業を割り当てる、加工・検査実績を記録する",
      );
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: LINKS_GIVEN,
          When: OPEN_RESULT,
          Then: "診断結果の2ページ目のプロセス図の説明に、『つながり: 加工方法を決定するから工数を見積もり、納期を回答する、工数を見積もり、納期を回答するから設備・作業を割り当てる、設備・作業を割り当てるから加工・検査実績を記録する』が載る",
        },
      ],
    },
    async () => {
      const [, links] = await readDiagramDescription();
      expect(links).toBe(
        "つながり: 加工方法を決定するから工数を見積もり、納期を回答する、工数を見積もり、納期を回答するから設備・作業を割り当てる、設備・作業を割り当てるから加工・検査実績を記録する",
      );
    },
  );
});

describe("[本体:IT導入提案:診断結果レポート]プロセス図の案内", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: OPEN_RESULT,
          Then: "診断結果の2ページ目の貴社のプロセスに、バリューチェーンに基づく分析結果であることの案内『バリューチェーンという手法に基づいて、貴社の業務内容を分析した結果です』が表示される",
        },
      ],
    },
    async () => {
      await openResult();
      const page = screen.getByRole("region", { name: "貴社のプロセス" });
      expect(
        within(page).getByText(/バリューチェーンという手法に基づいて、貴社の業務内容を分析した結果です/),
      ).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: OPEN_RESULT,
          Then: "診断結果の2ページ目の貴社のプロセスに、実際の流れと異なる場合があることの案内『プロセスのつながりはAIが業務の意味から決めたため、貴社の実際の流れと異なる場合があります』が表示される",
        },
      ],
    },
    async () => {
      await openResult();
      const page = screen.getByRole("region", { name: "貴社のプロセス" });
      expect(within(page).getByText(/実際の流れと異なる場合があります/)).toBeTruthy();
    },
  );
});

describe("[本体:IT導入提案:診断結果レポート]価値創出の業務の強みとシステム化状況", () => {
  const findEstimateRow = () => screen.getByRole("row", { name: /工数を見積もり、納期を回答する/ });

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "価値創出の業務『工数を見積もり、納期を回答する』のコア度が3のとき",
          When: OPEN_RESULT,
          Then: "診断結果の2ページ目の表の『工数を見積もり、納期を回答する』の行に、コア度『3点中3点』が表示される",
        },
      ],
    },
    async () => {
      await openResult();
      expect(within(findEstimateRow()).getByRole("img", { name: "3点中3点" })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "価値創出の業務『工数を見積もり、納期を回答する』のシステム化状況が0点のとき",
          When: OPEN_RESULT,
          Then: "診断結果の2ページ目の表の『工数を見積もり、納期を回答する』の行に、『0/30点』が表示される",
        },
      ],
    },
    async () => {
      await openResult();
      expect(within(findEstimateRow()).getByText("0/30点")).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given:
            "価値創出の業務『工数を見積もり、納期を回答する』のシステムの割合が0%で、データ分析とデータ連携をしていないとき",
          When: OPEN_RESULT,
          Then: "診断結果の2ページ目の表の『工数を見積もり、納期を回答する』の行に、『0%・分析と連携なし』が表示される",
        },
      ],
    },
    async () => {
      await openResult();
      expect(within(findEstimateRow()).getByText("0%・分析と連携なし")).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "価値創出の業務『工数を見積もり、納期を回答する』が、提案の対象のとき",
          When: OPEN_RESULT,
          Then: "診断結果の2ページ目の表の『工数を見積もり、納期を回答する』の行に、『（提案の対象）』が含まれる",
        },
      ],
    },
    async () => {
      await openResult();
      expect(within(findEstimateRow()).getByText("（提案の対象）")).toBeTruthy();
    },
  );
});

describe("[本体:IT導入提案:診断結果レポート]省力化の業務の強みとシステム化状況", () => {
  const recordRow = () => screen.getByRole("row", { name: /加工・検査実績を記録する/ });

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: OPEN_RESULT,
          Then: "診断結果の2ページ目の表の『加工・検査実績を記録する』の行に、『評価なし』が表示される",
        },
      ],
    },
    async () => {
      await openResult();
      expect(within(recordRow()).getByText("評価なし")).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "省力化の業務『加工・検査実績を記録する』のシステム化状況が7点のとき",
          When: OPEN_RESULT,
          Then: "診断結果の2ページ目の表の『加工・検査実績を記録する』の行に、『7/30点』が表示される",
        },
      ],
    },
    async () => {
      await openResult();
      expect(within(recordRow()).getByText("7/30点")).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given:
            "省力化の業務『加工・検査実績を記録する』のシステムの割合が70%で、データ分析とデータ連携をしていないとき",
          When: OPEN_RESULT,
          Then: "診断結果の2ページ目の表の『加工・検査実績を記録する』の行に、『70%・分析と連携なし』が表示される",
        },
      ],
    },
    async () => {
      await openResult();
      expect(within(recordRow()).getByText("70%・分析と連携なし")).toBeTruthy();
    },
  );
});

describe("[本体:IT導入提案:診断結果レポート]プロセスのつながりを読み取れなかったときの表示", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: "プロセスのつながりを読み取れなかったとき",
          When: OPEN_RESULT,
          Then: `診断結果の2ページ目に『${NO_ARROW_NOTICE}』が表示される`,
        },
      ],
    },
    async () => {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      failProcessLinksReading();
      await openResult();
      await screen.findByRole("img", { name: /つながりはありません/ });
      expect(screen.getByText(NO_ARROW_NOTICE_PATTERN)).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: "プロセスのつながりを読み取れなかったとき",
          When: OPEN_RESULT,
          Then: `診断結果の2ページ目の『${NO_ARROW_NOTICE}』が、スクリーンリーダーへのエラーの通知として表示される`,
        },
      ],
    },
    async () => {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      failProcessLinksReading();
      await openResult();
      await screen.findByRole("img", { name: /つながりはありません/ });
      expect(screen.getByRole("alert").textContent).toMatch(NO_ARROW_NOTICE_PATTERN);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: "プロセスのつながりを読み取れなかったとき",
          When: OPEN_RESULT,
          Then: "診断結果の2ページ目のプロセス図の説明に『つながりはありません』が含まれる",
        },
      ],
    },
    async () => {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      failProcessLinksReading();
      await openResult();
      expect((await screen.findByRole("img", { name: /つながりはありません/ })).getAttribute("aria-label")).toContain(
        "つながりはありません",
      );
    },
  );
});

const findRow = (name: string) =>
  within(screen.getByRole("region", { name: "間接部門" }))
    .getByText(name)
    .closest("li") as HTMLElement;

describe("[本体:IT導入提案:診断結果レポート]間接業務の並び順", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "専任換算人数が、給与計算3.2人、請求・入金確認0.6人、経費精算は未算定のとき",
          When: OPEN_RESULT,
          Then: "診断結果の3ページ目の間接業務は、『給与計算』『請求・入金確認』『経費精算』の順に並ぶ",
        },
      ],
    },
    async () => {
      await openResult();
      const rows = within(screen.getByRole("region", { name: "間接部門" })).getAllByRole("listitem");
      expect(rows.map((row) => row.textContent?.match(/^(給与計算|請求・入金確認|経費精算)/)?.[1])).toEqual([
        "給与計算",
        "請求・入金確認",
        "経費精算",
      ]);
    },
  );
});

describe("[本体:IT導入提案:診断結果レポート]間接業務ごとのシステム化状況", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given:
            "間接業務『給与計算』のシステム化状況が27点で、システムの割合が90%、データ分析とデータ連携をしているとき",
          When: OPEN_RESULT,
          Then: "診断結果の3ページ目の『給与計算』に『27点・90%・分析と連携あり』が表示される",
        },
      ],
    },
    async () => {
      await openResult();
      expect(findRow("給与計算").textContent).toContain("27点・90%・分析と連携あり");
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given:
            "間接業務『請求・入金確認』のシステム化状況が4点で、システムの割合が40%、データ分析とデータ連携をしていないとき",
          When: OPEN_RESULT,
          Then: "診断結果の3ページ目の『請求・入金確認』に『4点・40%・分析と連携なし』が表示される",
        },
      ],
    },
    async () => {
      await openResult();
      expect(findRow("請求・入金確認").textContent).toContain("4点・40%・分析と連携なし");
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given:
            "間接業務『経費精算』のシステム化状況が0点で、システムの割合が0%、データ分析とデータ連携をしていないとき",
          When: OPEN_RESULT,
          Then: "診断結果の3ページ目の『経費精算』に『0点・0%・分析と連携なし』が表示される",
        },
      ],
    },
    async () => {
      await openResult();
      expect(findRow("経費精算").textContent).toContain("0点・0%・分析と連携なし");
    },
  );
});

describe("[本体:IT導入提案:診断結果レポート]間接業務の提案の対象の表示", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "間接業務『請求・入金確認』が、提案の対象のとき",
          When: OPEN_RESULT,
          Then: "診断結果の3ページ目の『請求・入金確認』に『（提案の対象）』が含まれる",
        },
      ],
    },
    async () => {
      await openResult();
      expect(within(findRow("請求・入金確認")).getByText("（提案の対象）")).toBeTruthy();
    },
  );
});

describe("[本体:IT導入提案:診断結果レポート]回答された間接業務が無いときの表示", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: "間接業務を1件も選んでいないとき",
          When: OPEN_RESULT_WITHOUT_INDIRECT_TASKS,
          Then: "診断結果の3ページ目に『回答された間接業務はありません。』が表示される",
        },
      ],
    },
    async () => {
      respondToDiagnosesWith(diagnoseResponseWithoutIndirectTaskFixture);
      await openResult({ indirectTaskNames: [] });
      expect(screen.getByText(/回答された間接業務はありません/)).toBeTruthy();
    },
  );
});

describe("[本体:IT導入提案:診断結果レポート]問い合わせフォームへのリンク", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: OPEN_RESULT,
          Then: "診断結果の『問い合わせ』のリンク先は、問い合わせフォーム『https://forms.gle/3Ufx2PUYRW8N4mEp9』になる",
        },
      ],
    },
    async () => {
      await openResult();
      expect(screen.getByRole("link", { name: "問い合わせ" }).getAttribute("href")).toBe(
        "https://forms.gle/3Ufx2PUYRW8N4mEp9",
      );
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [{ When: OPEN_RESULT, Then: "診断結果の『問い合わせ』は新しいタブで開く" }],
    },
    async () => {
      await openResult();
      expect(screen.getByRole("link", { name: "問い合わせ" }).getAttribute("target")).toBe("_blank");
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [{ When: OPEN_RESULT, Then: "診断結果の『問い合わせ』は、リンク元の情報を渡さずに開く" }],
    },
    async () => {
      await openResult();
      const link = screen.getByRole("link", { name: "問い合わせ" });
      expect(link.getAttribute("rel")?.split(" ").sort()).toEqual(["noopener", "noreferrer"]);
    },
  );
});

describe("[本体:IT導入提案:診断結果レポート]PDF出力", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [...OPEN_RESULT, PRINT],
          Then: "診断結果の見出しが表示された状態で、ブラウザの印刷が実行される",
        },
      ],
    },
    async () => {
      const printer = createFakePrinter();
      const user = await openResult({ printer });
      await user.click(screen.getByRole("button", { name: "PDF出力" }));
      expect(printer.printedHeadings).toEqual([
        expect.arrayContaining(["攻めの投資", "守りの投資", "貴社のプロセス", "間接部門"]),
      ]);
    },
  );
});

describe("[本体:IT導入提案:診断結果レポート]確認できなかった候補製品や活用案の案内", () => {
  const EXCLUDED_NOTICE_PATTERN = /確認できなかった一部/;
  const GIVEN_HAS_EXCLUDED = "AI が挙げた候補製品や活用案に、確認できなかったものがあるとき";
  const GIVEN_NO_EXCLUDED = "AI が挙げた候補製品や活用案に、確認できなかったものが無いとき";

  function findFirstPage(): HTMLElement {
    return screen.getByRole("region", { name: "攻めの投資、守りの投資" });
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: GIVEN_HAS_EXCLUDED,
          When: OPEN_RESULT,
          Then: "診断結果の1ページ目に、『確認できなかった一部』を含む案内が表示される",
        },
      ],
    },
    async () => {
      respondToDiagnosesWith({ ...diagnoseResponseFixture, hasExcludedCandidatesOrIdeas: true });
      await openResult();
      expect(within(findFirstPage()).getByText(EXCLUDED_NOTICE_PATTERN)).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: GIVEN_HAS_EXCLUDED,
          When: OPEN_RESULT,
          Then: "診断結果の1ページ目の『確認できなかった一部』を含む案内が、スクリーンリーダーへの状況の通知として表示される",
        },
      ],
    },
    async () => {
      respondToDiagnosesWith({ ...diagnoseResponseFixture, hasExcludedCandidatesOrIdeas: true });
      await openResult();
      const notices = within(findFirstPage())
        .getAllByRole("status")
        .map((notice) => notice.textContent);
      expect(notices).toContainEqual(expect.stringMatching(EXCLUDED_NOTICE_PATTERN));
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: GIVEN_NO_EXCLUDED,
          When: OPEN_RESULT,
          Then: "診断結果の1ページ目に、『確認できなかった一部』を含む案内が表示されない",
        },
      ],
    },
    async () => {
      respondToDiagnosesWith({ ...diagnoseResponseFixture, hasExcludedCandidatesOrIdeas: false });
      await openResult();
      expect(within(findFirstPage()).queryByText(EXCLUDED_NOTICE_PATTERN)).toBeNull();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗", "回復確認"],
      steps: [
        {
          Given: GIVEN_HAS_EXCLUDED,
          When: OPEN_RESULT,
          Then: "診断結果の1ページ目に、『確認できなかった一部』を含む案内が表示される",
        },
        {
          Given: GIVEN_NO_EXCLUDED,
          When: [START_NEW_DIAGNOSIS, ...OPEN_RESULT],
          Then: "診断結果の1ページ目に、『確認できなかった一部』を含む案内が表示されない",
        },
      ],
    },
    async () => {
      respondToDiagnosesWith({ ...diagnoseResponseFixture, hasExcludedCandidatesOrIdeas: true });
      const user = await openResult();
      expect(within(findFirstPage()).getByText(EXCLUDED_NOTICE_PATTERN)).toBeTruthy();

      respondToDiagnosesWith({ ...diagnoseResponseFixture, hasExcludedCandidatesOrIdeas: false });
      await user.click(screen.getByRole("button", { name: "新しい診断を始める" }));
      await submitMetalDiagnosis(user, INDIRECT_TASK_NAMES);
      await screen.findByRole("heading", { name: "貴社のプロセス" });
      expect(within(findFirstPage()).queryByText(EXCLUDED_NOTICE_PATTERN)).toBeNull();
    },
  );
});
