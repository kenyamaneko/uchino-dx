import { expect } from "@playwright/test";
import type { ClaudeAnswers } from "./claudeMockServer";
import { test } from "./localScenarioTest";
import { enterSystemPercent, findInputScreen } from "./screenOperations";
import { defineCase } from "./testCase";

const ORDERING_PROCESS_ID = "01900000-0000-7000-8000-000000000611";
const BAKING_PROCESS_ID = "01900000-0000-7000-8000-000000000612";
const SERVING_PROCESS_ID = "01900000-0000-7000-8000-000000000613";
const INVOICE_TASK_ID = "01900000-0000-7000-8000-000000000701";
const RECIPE_PRODUCT_ID = "01900000-0000-7000-8000-000000000801";
const ORDER_PRODUCT_ID = "01900000-0000-7000-8000-000000000802";
const INVOICE_PRODUCT_ID = "01900000-0000-7000-8000-000000000803";

const CLAUDE_ANSWERS: ClaudeAnswers = {
  questions: {
    [BAKING_PROCESS_ID]: {
      question: "パンの製法を決めるのプロセスで、国産小麦の味を生かすために何を工夫していますか",
      answerExample: "季節ごとに水の量を変える",
    },
    [SERVING_PROCESS_ID]: {
      question: "店頭で接客するのプロセスで、国産小麦の味を伝えるために何を工夫していますか",
      answerExample: "試食を出して産地を伝える",
    },
  },
  coreness: { [BAKING_PROCESS_ID]: 3 },
  analyses: {
    [INVOICE_TASK_ID]: {
      problemSummary: "請求書の作成に時間がかかる",
      productFits: [
        { productId: INVOICE_PRODUCT_ID, fit: "fits", evidenceUrls: ["https://example.com/evidence/invoice"] },
      ],
    },
  },
  targetProposals: {
    [BAKING_PROCESS_ID]: {
      summary: "製法をレシピ管理で共有すること",
      whatToDo: "製法をレシピ管理システムに登録する",
      implementationMethod: "パッケージの導入",
      reason: "味の工夫を全員で再現するため",
      benefit: "誰が作っても同じ味になる",
      productFits: [
        { productId: RECIPE_PRODUCT_ID, fit: "fits", evidenceUrls: ["https://example.com/evidence/recipe"] },
      ],
      candidateProductIds: [RECIPE_PRODUCT_ID],
      productConfirmation: "原価の計算に対応できるか確認してください",
    },
    [ORDERING_PROCESS_ID]: {
      summary: "発注をシステムで管理すること",
      productFits: [
        { productId: ORDER_PRODUCT_ID, fit: "fits", evidenceUrls: ["https://example.com/evidence/unknown"] },
      ],
      candidateProductIds: [ORDER_PRODUCT_ID],
    },
    [INVOICE_TASK_ID]: { summary: "請求書を自動で作ること", candidateProductIds: [INVOICE_PRODUCT_ID] },
  },
  utilizationIdeas: [
    {
      productId: RECIPE_PRODUCT_ID,
      processId: SERVING_PROCESS_ID,
      idea: "店頭でアレルギーの情報を確認する",
      confirmations: ["店頭の端末で表示できるか"],
    },
  ],
  links: [{ fromProcessId: ORDERING_PROCESS_ID, toProcessId: BAKING_PROCESS_ID }],
};

test.describe("[シナリオテスト]販売形態のビジネスの投資の提案を受け取る", () => {
  defineCase(
    test,
    {
      steps: [
        {
          Given: "本日、誰も質問の生成・診断の送信・プロセスのつながりの読み取りを行っていないとき",
          When: ["ホーム画面を開く"],
          Then: "ホーム画面の「診断を始める」ボタンが押せる",
        },
        {
          Given: "事業概要の「ビジネスの候補」でビジネスを選んでいないとき",
          When: ["ホーム画面で「診断を始める」を押す", "事業概要で「次へ →」を押す"],
          Then: "事業概要に「ビジネスを選択してください」が表示される",
        },
        {
          Given: "事業概要で販売形態を1つも選んでいないとき",
          When: [
            "事業概要の検索欄「ビジネス」に「ベーカリー」を入力する",
            "事業概要の「ビジネスの候補」で「テストベーカリー — 卸売業、小売業」を選ぶ",
            "事業概要で「次へ →」を押す",
          ],
          Then: "事業概要に「販売形態を1つ以上選択」が表示される",
        },
        {
          Given: "事業概要の「1つ目（必須）」に何も入力していないとき",
          When: ["事業概要で販売形態の「店舗」を選ぶ", "事業概要で「次へ →」を押す"],
          Then: "事業概要に「理由を具体的に入力してください」と、業務「原材料を発注する」「パンの製法を決める」「店頭で接客する」のチェックボックスが表示される",
        },
        {
          When: [
            "事業概要の「1つ目（必須）」に「国産小麦の味」を入力する",
            "事業概要で業務「原材料を発注する」を選ぶ",
            "事業概要で業務「パンの製法を決める」を選ぶ",
            "事業概要で業務「店頭で接客する」を選ぶ",
            "事業概要で「次へ →」を押す",
          ],
          Then: "事業部門に「原材料を発注する」の回答欄と「0 / 3 件完了」が表示され、「次へ →」は押せない",
        },
        {
          When: [
            "事業部門で「ある」を選ぶ",
            "事業部門の「どのようなことに困っていますか？」に「発注を紙で管理していて漏れる」を入力する",
            "事業部門の「専任の担当者（人）」に 1 を入力する",
            "事業部門の「兼任の担当者（人）」に 2 を入力する",
            "事業部門の「兼任者がこの業務に使う割合（%）」に 50 を入力する",
          ],
          Then: "事業部門に「1 / 3 件完了」が表示される",
        },
        {
          When: ["事業部門で「次の業務へ →」を押す"],
          Then: "事業部門に、質問「パンの製法を決めるのプロセスで、国産小麦の味を生かすために何を工夫していますか」と「回答例：季節ごとに水の量を変える」が表示される",
        },
        {
          When: [
            "事業部門の「具体的な工夫」に「毎朝、気温に合わせて発酵時間を変える」を入力する",
            "事業部門の数値欄「システム」に 40 を入力する",
            "事業部門で「システムのデータを分析している」を選ぶ",
            "事業部門で「次の業務へ →」を押す",
            "事業部門の「回答の選択」で「わからない・特になし」を選ぶ",
          ],
          Then: "事業部門に「3 / 3 件完了」が表示され、「次へ →」が押せる",
        },
        {
          When: ["事業部門を再読み込みする", "事業部門で「← 前の業務へ」を押す"],
          Then: "事業部門の「パンの製法を決める」に、「具体的な工夫」が「毎朝、気温に合わせて発酵時間を変える」、数値欄「システム」が 40 で残り、「3 / 3 件完了」が表示される",
        },
        {
          When: [
            "事業部門で「次へ →」を押す",
            "間接部門で「請求書発行」を選ぶ",
            "間接部門で「勤怠管理」を選ぶ",
            "間接部門の「請求書発行の回答」で「ある」を選ぶ",
            "間接部門の「請求書発行の回答」の「どのようなことに困っていますか？」に「請求書を手作業で作っている」を入力する",
            "間接部門の「請求書発行の回答」の数値欄「システム」に 20 を入力する",
            "間接部門の「請求書発行の回答」で「関連業務とシステムでデータを連携している」を選ぶ",
            "間接部門の「請求書発行の回答」の「兼任の担当者（人）」に 2 を入力する",
            "間接部門の「請求書発行の回答」の「兼任者がこの業務に使う割合（%）」に 50 を入力する",
            "間接部門の「勤怠管理の回答」で「ない」を選ぶ",
            "間接部門の「勤怠管理の回答」の数値欄「システム」に 100 を入力する",
            "間接部門の「勤怠管理の回答」の「専任の担当者（人）」に 3 を入力する",
            "間接部門で「診断する」を押す",
          ],
          Then: "診断結果画面の 1 ページ目に、「貴社がやるべきDXは」と、順に「「製法をレシピ管理で共有すること」」「「発注をシステムで管理すること」」「「請求書を自動で作ること」」が表示され、「攻めの投資」の「パンの製法を決める」に、「製法をレシピ管理システムに登録する」「パッケージの導入」「味の工夫を全員で再現するため」「誰が作っても同じ味になる」、「比較する製品」のリンク先が「https://example.com/products/recipe」の「テストレシピ管理」、「原価の計算に対応できるか確認してください」が表示され、「守りの投資」に順に「原材料を発注する」「請求書発行」が表示され、「原材料を発注する」に「比較する製品」が無く、「請求書発行」に「テスト請求書」が表示され、「テストレシピ管理を店頭で接客するにも使う」「店頭でアレルギーの情報を確認する」「店頭の端末で表示できるか」「確認できなかった一部の」が表示される",
        },
        {
          When: ["診断結果画面を再読み込みする"],
          Then: "診断結果画面が表示され、プロセス図の名前が「プロセスのつながり 1本」、図の読み上げの名前が「プロセス: 原材料を発注する、パンの製法を決める、店頭で接客する。つながり: 原材料を発注するからパンの製法を決める。」になり、表の「原材料を発注する」が「（提案の対象）」「評価なし」「0/30点」「0%・分析と連携なし」、「パンの製法を決める」が「（提案の対象）」「3点中3点」「8/30点」「40%・分析あり・連携なし」、「店頭で接客する」が「3点中0点」「0/30点」「0%・分析と連携なし」になり、3 ページ目の「間接部門」に、順に、「10点・100%・分析と連携なし」の「勤怠管理」と、「（提案の対象）」「4点・20%・分析なし・連携あり」の「請求書発行」が表示される",
        },
        {
          When: ["診断結果画面で「PDF出力」を押す"],
          Then: "「テストベーカリーの診断結果」を表示した診断結果画面で、ブラウザの印刷が 1 回求められる",
        },
      ],
    },
    async ({ page, appUrl, claude }) => {
      claude.answers = CLAUDE_ANSWERS;
      await page.addInitScript(() => {
        const print = window.print.bind(window);
        window.print = () => {
          const { dataset } = document.documentElement;
          dataset.printRequestCount = String(Number(dataset.printRequestCount ?? "0") + 1);
          print();
        };
      });
      const overview = findInputScreen(page, "事業概要");
      const division = findInputScreen(page, "事業部門");
      const indirect = findInputScreen(page, "間接部門");
      const nextInOverview = overview.getByRole("button", { name: "次へ →", exact: true });
      const nextInDivision = division.getByRole("button", { name: "次へ →", exact: true });
      const nextProcessButton = division.getByRole("button", { name: "次の業務へ →" });

      await test.step("ステップ 1", async () => {
        await page.goto(appUrl);

        await expect(page.getByRole("button", { name: "診断を始める" })).toBeEnabled();
      });

      await test.step("ステップ 2", async () => {
        await page.getByRole("button", { name: "診断を始める" }).click();
        await nextInOverview.click();

        await expect(overview.getByText("ビジネスを選択してください")).toBeVisible();
      });

      await test.step("ステップ 3", async () => {
        await overview.getByRole("searchbox", { name: "ビジネス", exact: true }).fill("ベーカリー");
        await overview
          .getByRole("combobox", { name: "ビジネスの候補" })
          .selectOption({ label: "テストベーカリー — 卸売業、小売業" });
        await nextInOverview.click();

        await expect(overview.getByText("販売形態を1つ以上選択")).toBeVisible();
      });

      await test.step("ステップ 4", async () => {
        await overview.getByRole("checkbox", { name: "店舗" }).check();
        await nextInOverview.click();

        await expect(overview.getByText("理由を具体的に入力してください")).toBeVisible();
        await expect(overview.getByRole("checkbox", { name: "原材料を発注する" })).toBeVisible();
        await expect(overview.getByRole("checkbox", { name: "パンの製法を決める" })).toBeVisible();
        await expect(overview.getByRole("checkbox", { name: "店頭で接客する" })).toBeVisible();
      });

      await test.step("ステップ 5", async () => {
        await overview.getByRole("textbox", { name: "1つ目（必須）" }).fill("国産小麦の味");
        await overview.getByRole("checkbox", { name: "原材料を発注する" }).check();
        await overview.getByRole("checkbox", { name: "パンの製法を決める" }).check();
        await overview.getByRole("checkbox", { name: "店頭で接客する" }).check();
        await nextInOverview.click();

        await expect(division.getByRole("heading", { name: "原材料を発注する", exact: true })).toBeVisible();
        await expect(division.getByRole("radio", { name: "ある" })).toBeVisible();
        await expect(division.getByText("0 / 3 件完了")).toBeVisible();
        await expect(nextInDivision).toBeDisabled();
      });

      await test.step("ステップ 6", async () => {
        await division.getByRole("radio", { name: "ある" }).check();
        await division
          .getByRole("textbox", { name: "どのようなことに困っていますか？" })
          .fill("発注を紙で管理していて漏れる");
        await division.getByRole("spinbutton", { name: "専任の担当者（人）" }).fill("1");
        await division.getByRole("spinbutton", { name: "兼任の担当者（人）" }).fill("2");
        await division.getByRole("spinbutton", { name: "兼任者がこの業務に使う割合（%）" }).fill("50");

        await expect(division.getByText("1 / 3 件完了")).toBeVisible();
      });

      await test.step("ステップ 7", async () => {
        await nextProcessButton.click();

        await expect(
          division.getByText("パンの製法を決めるのプロセスで、国産小麦の味を生かすために何を工夫していますか"),
        ).toBeVisible();
        await expect(division.getByText("回答例：季節ごとに水の量を変える")).toBeVisible();
      });

      await test.step("ステップ 8", async () => {
        await division.getByRole("textbox", { name: "具体的な工夫" }).fill("毎朝、気温に合わせて発酵時間を変える");
        await enterSystemPercent(division, "40");
        await division.getByRole("checkbox", { name: "システムのデータを分析している" }).check();
        await nextProcessButton.click();
        await division.getByRole("combobox", { name: "回答の選択" }).selectOption({ label: "わからない・特になし" });

        await expect(division.getByText("3 / 3 件完了")).toBeVisible();
        await expect(nextInDivision).toBeEnabled();
      });

      await test.step("ステップ 9", async () => {
        await page.reload();
        await division.getByRole("button", { name: "← 前の業務へ" }).click();

        await expect(division.getByRole("heading", { name: "パンの製法を決める", exact: true })).toBeVisible();
        await expect(division.getByRole("textbox", { name: "具体的な工夫" })).toHaveValue(
          "毎朝、気温に合わせて発酵時間を変える",
        );
        await expect(division.getByRole("spinbutton", { name: "システム", exact: true })).toHaveValue("40");
        await expect(division.getByText("3 / 3 件完了")).toBeVisible();
      });

      const proposalPage = page.getByRole("region", { name: "攻めの投資、守りの投資" });

      await test.step("ステップ 10", async () => {
        await nextInDivision.click();
        await indirect.getByRole("checkbox", { name: "請求書発行" }).check();
        await indirect.getByRole("checkbox", { name: "勤怠管理" }).check();
        const invoice = indirect.getByRole("region", { name: "請求書発行の回答" });
        await invoice.getByRole("radio", { name: "ある" }).check();
        await invoice
          .getByRole("textbox", { name: "どのようなことに困っていますか？" })
          .fill("請求書を手作業で作っている");
        await enterSystemPercent(invoice, "20");
        await invoice.getByRole("checkbox", { name: "関連業務とシステムでデータを連携している" }).check();
        await invoice.getByRole("spinbutton", { name: "兼任の担当者（人）" }).fill("2");
        await invoice.getByRole("spinbutton", { name: "兼任者がこの業務に使う割合（%）" }).fill("50");
        const attendance = indirect.getByRole("region", { name: "勤怠管理の回答" });
        await attendance.getByRole("radio", { name: "ない" }).check();
        await enterSystemPercent(attendance, "100");
        await attendance.getByRole("spinbutton", { name: "専任の担当者（人）" }).fill("3");
        await indirect.getByRole("button", { name: "診断する" }).click();

        await expect(proposalPage.getByText("貴社がやるべきDXは")).toBeVisible();
        await expect(proposalPage).toContainText(
          /「製法をレシピ管理で共有すること」[\s\S]*「発注をシステムで管理すること」[\s\S]*「請求書を自動で作ること」/,
        );
        const offense = proposalPage
          .locator("section")
          .filter({ has: page.getByRole("heading", { name: "攻めの投資", exact: true }) });
        const defense = proposalPage
          .locator("section")
          .filter({ has: page.getByRole("heading", { name: "守りの投資", exact: true }) });
        const baking = offense
          .getByRole("article")
          .filter({ has: page.getByRole("heading", { name: "パンの製法を決める" }) });
        await expect(baking.getByText("製法をレシピ管理システムに登録する")).toBeVisible();
        await expect(baking.getByText("パッケージの導入")).toBeVisible();
        await expect(baking.getByText("味の工夫を全員で再現するため")).toBeVisible();
        await expect(baking.getByText("誰が作っても同じ味になる")).toBeVisible();
        await expect(baking.getByText("比較する製品")).toBeVisible();
        await expect(baking.getByRole("link", { name: "テストレシピ管理" })).toHaveAttribute(
          "href",
          "https://example.com/products/recipe",
        );
        await expect(baking.getByText("原価の計算に対応できるか確認してください")).toBeVisible();
        await expect(defense.getByRole("heading", { level: 3 })).toHaveText(["原材料を発注する", "請求書発行"]);
        const ordering = defense
          .getByRole("article")
          .filter({ has: page.getByRole("heading", { name: "原材料を発注する" }) });
        await expect(ordering.getByText("比較する製品")).toHaveCount(0);
        const invoiceProposal = defense
          .getByRole("article")
          .filter({ has: page.getByRole("heading", { name: "請求書発行" }) });
        await expect(invoiceProposal.getByText("テスト請求書")).toBeVisible();
        await expect(proposalPage.getByText("テストレシピ管理を店頭で接客するにも使う")).toBeVisible();
        await expect(proposalPage.getByText("店頭でアレルギーの情報を確認する")).toBeVisible();
        await expect(proposalPage.getByText("店頭の端末で表示できるか")).toBeVisible();
        await expect(proposalPage.getByText("確認できなかった一部の")).toBeVisible();
      });

      await test.step("ステップ 11", async () => {
        await page.reload();

        await expect(proposalPage).toBeVisible();
        const diagram = page.getByRole("figure", { name: "プロセスのつながり 1本" });
        await expect(
          diagram.getByRole("img", {
            name: "プロセス: 原材料を発注する、パンの製法を決める、店頭で接客する。つながり: 原材料を発注するからパンの製法を決める。",
          }),
        ).toBeVisible();
        const orderingRow = page
          .getByRole("row")
          .filter({ has: page.getByRole("rowheader", { name: "原材料を発注する" }) });
        await expect(orderingRow).toContainText("（提案の対象）");
        await expect(orderingRow).toContainText("評価なし");
        await expect(orderingRow).toContainText(/(?<![0-9])0\/30点/);
        await expect(orderingRow).toContainText(/(?<![0-9])0%・分析と連携なし/);
        const bakingRow = page
          .getByRole("row")
          .filter({ has: page.getByRole("rowheader", { name: "パンの製法を決める" }) });
        await expect(bakingRow).toContainText("（提案の対象）");
        await expect(bakingRow.getByRole("img", { name: "3点中3点" })).toBeVisible();
        await expect(bakingRow).toContainText(/(?<![0-9])8\/30点/);
        await expect(bakingRow).toContainText("40%・分析あり・連携なし");
        const servingRow = page
          .getByRole("row")
          .filter({ has: page.getByRole("rowheader", { name: "店頭で接客する" }) });
        await expect(servingRow.getByRole("img", { name: "3点中0点" })).toBeVisible();
        await expect(servingRow).toContainText(/(?<![0-9])0\/30点/);
        await expect(servingRow).toContainText(/(?<![0-9])0%・分析と連携なし/);
        await expect(page.getByRole("region", { name: "間接部門" }).getByRole("listitem")).toHaveText([
          /勤怠管理[\s\S]*(?<![0-9])10点・100%・分析と連携なし/,
          /請求書発行[\s\S]*（提案の対象）[\s\S]*(?<![0-9])4点・20%・分析なし・連携あり/,
        ]);
      });

      await test.step("ステップ 12", async () => {
        await page.getByRole("button", { name: "PDF出力" }).click();

        await expect(page.getByText("テストベーカリーの診断結果").first()).toBeVisible();
        await expect(page.locator("html")).toHaveAttribute("data-print-request-count", "1");
      });
    },
  );
});
