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
  issueDegrees: { [ORDERING_PROCESS_ID]: 2, [INVOICE_TASK_ID]: 2 },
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
      summary: "製法をレシピ管理で共有する",
      whatToDo: "製法を登録できるシステムを導入する",
      reason: "味の工夫を全員で再現するため",
      benefit: "誰が作っても同じ味になる",
      productFits: [
        { productId: RECIPE_PRODUCT_ID, fit: "fits", evidenceUrls: ["https://example.com/evidence/recipe"] },
      ],
      candidateProductIds: [RECIPE_PRODUCT_ID],
      implementationConfirmation: "原価の計算に対応できるか確認してください",
    },
    [ORDERING_PROCESS_ID]: {
      summary: "発注をシステムで管理する",
      productFits: [
        { productId: ORDER_PRODUCT_ID, fit: "fits", evidenceUrls: ["https://example.com/evidence/unknown"] },
      ],
      candidateProductIds: [ORDER_PRODUCT_ID],
    },
    [INVOICE_TASK_ID]: { summary: "請求書を自動で作る", candidateProductIds: [INVOICE_PRODUCT_ID] },
  },
  utilizationIdeas: [
    {
      productId: RECIPE_PRODUCT_ID,
      processId: SERVING_PROCESS_ID,
      idea: "店頭でアレルギーの情報を確認する",
    },
  ],
};

test.describe("[シナリオテスト]販売形態のビジネスの投資の提案を受け取る", () => {
  defineCase(
    test,
    {
      steps: [
        {
          Given: "本日、誰も質問の生成・診断の送信を行っていないとき",
          When: ["ホーム画面を開く"],
          Then: "ホーム画面の2つの「診断を始める」ボタンが押せる",
        },
        {
          Given: "事業概要の「小分類」で何も選んでいないとき",
          When: ["ホーム画面で「診断を始める」を押す", "事業概要で「次へ →」を押す"],
          Then: "事業概要に「小分類を選択してください」が表示される",
        },
        {
          Given: "事業概要で販売形態を1つも選んでいないとき",
          When: [
            "事業概要の検索欄「小分類の検索」に「ベーカリー」を入力する",
            "事業概要の「小分類」で「テストベーカリー — 卸売業、小売業」を選ぶ",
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
          Then: "事業部門に「原材料を発注する」「パンの製法を決める」「店頭で接客する」の回答欄と「0/3 回答済み」が表示され、困りごとの「ある」と「ない」は未選択で、「次へ →」は押せない",
        },
        {
          When: [
            "事業部門の「原材料を発注するの回答」で「ある」を選ぶ",
            "事業部門の「原材料を発注するの回答」の「どのようなことに困っていますか？」に「発注を紙で管理していて漏れる」を入力する",
          ],
          Then: "事業部門に「1/3 回答済み」が表示され、「原材料を発注する」の困りごとは「発注を紙で管理していて漏れる」になる。「パンの製法を決める」に質問「パンの製法を決めるのプロセスで、国産小麦の味を生かすために何を工夫していますか」が表示され、「工夫がある」と「工夫は特にない」は未選択で、「具体的な工夫」の入力欄は表示されない",
        },
        {
          When: ["事業部門で「未回答の質問」を押す"],
          Then: "事業部門の「パンの製法を決めるの回答」で「工夫がある」にフォーカスが移る",
        },
        {
          When: [
            "事業部門の「パンの製法を決めるの回答」で「工夫がある」を選ぶ",
            "事業部門の「パンの製法を決めるの回答」の「具体的な工夫」に「毎朝、気温に合わせて発酵時間を変える」を入力する",
            "事業部門の「パンの製法を決めるの回答」の数値欄「システム」に 40 を入力する",
            "事業部門の「パンの製法を決めるの回答」で「システムのデータを分析している」を選ぶ",
            "事業部門の「店頭で接客するの回答」で「工夫は特にない」を選ぶ",
          ],
          Then: "事業部門に「3/3 回答済み」が表示され、「店頭で接客するの回答」の「具体的な工夫」の入力欄と「未回答の質問」のリンクは表示されず、「次へ →」が押せる",
        },
        {
          When: ["事業部門を再読み込みする"],
          Then: "事業部門の「パンの製法を決めるの回答」に、「具体的な工夫」が「毎朝、気温に合わせて発酵時間を変える」、数値欄「システム」が 40 で残り、「3/3 回答済み」が表示される",
        },
        {
          When: ["事業部門の「パンの製法を決めるの回答」の「具体的な工夫」を消す"],
          Then: "事業部門に「2/3 回答済み」と「未回答の質問」のリンクが表示され、「次へ →」は押せない",
        },
        {
          When: ["事業部門で「未回答の質問」を押す"],
          Then: "事業部門の「パンの製法を決めるの回答」で「具体的な工夫」にフォーカスが移る",
        },
        {
          When: [
            "事業部門の「パンの製法を決めるの回答」の「具体的な工夫」に「毎朝、気温に合わせて発酵時間を変える」を入力する",
          ],
          Then: "事業部門に「3/3 回答済み」が表示され、「次へ →」が押せる",
        },
        {
          When: ["事業部門で「次へ →」を押す", "間接部門で「請求書発行」を選ぶ", "間接部門で「勤怠管理」を選ぶ"],
          Then: "間接部門に「請求書発行」「勤怠管理」の回答欄と「0/2 回答済み」が表示され、「次へ →」は押せない",
        },
        {
          When: [
            "間接部門の「請求書発行の回答」で「ある」を選ぶ",
            "間接部門の「請求書発行の回答」の「どのようなことに困っていますか？」に「請求書を手作業で作っている」を入力する",
            "間接部門の「請求書発行の回答」の数値欄「システム」に 20 を入力する",
            "間接部門の「請求書発行の回答」で「関連業務とシステムでデータを連携している」を選ぶ",
            "間接部門で「未回答の質問」を押す",
          ],
          Then: "間接部門の「勤怠管理の回答」で「ある」にフォーカスが移る",
        },
        {
          When: [
            "間接部門の「勤怠管理の回答」で「ない」を選ぶ",
            "間接部門の「勤怠管理の回答」の数値欄「システム」に 100 を入力する",
          ],
          Then: "間接部門に「2/2 回答済み」が表示され、「未回答の質問」のリンクは表示されず、「次へ →」が押せる",
        },
        {
          When: ["間接部門で「次へ →」を押す"],
          Then: "コストに「業務にかかる人手・時間」が表示される",
        },
        {
          When: [
            "コストの「業務にかかる人手・時間」で請求書発行の負担の度合いを50にする",
            "コストの「業務にかかる人手・時間」で勤怠管理の負担の度合いを90にする",
            "コストの「業務にかかる人手・時間」で事業部門の日常業務である原材料を発注するの負担の度合いを80にする",
          ],
          Then: "コストの「業務にかかる人手・時間」に、負担の度合いが「請求書発行」は50、「勤怠管理」は90、「原材料を発注する」は80と表示される",
        },
        {
          When: ["コストで「← 戻る」を押す"],
          Then: "間接部門で「請求書発行」「勤怠管理」が選ばれ、「2/2 回答済み」が表示される",
        },
        {
          When: ["間接部門で「勤怠管理」の選択を外す"],
          Then: "間接部門に「1/1 回答済み」が表示され、「次へ →」が押せる",
        },
        {
          When: ["間接部門で「次へ →」を押す"],
          Then: "コストの「業務にかかる人手・時間」から「勤怠管理」が消え、負担の度合いは「請求書発行」の50と「原材料を発注する」の80の2件になる",
        },
        {
          When: ["コストを再読み込みする"],
          Then: "コストの「業務にかかる人手・時間」に、負担の度合いが「請求書発行」は50、「原材料を発注する」は80で残る",
        },
        {
          When: ["コストで「← 戻る」を押す", "間接部門で「勤怠管理」を選ぶ"],
          Then: "間接部門の「勤怠管理の回答」に、困りごとが「ない」、数値欄「システム」が 100 で残り、「2/2 回答済み」が表示される",
        },
        {
          When: ["間接部門で「次へ →」を押す"],
          Then: "コストの「業務にかかる人手・時間」に、負担の度合いが「請求書発行」は50、「勤怠管理」は90、「原材料を発注する」は80と表示される",
        },
        {
          Given: "AI が原材料を発注する・請求書発行の困り度合いを2点と採点するとき",
          When: ["コストで「診断する」を押す"],
          Then: "診断結果画面に「貴社がやるべきDXは」と、順に「製法をレシピ管理で共有すること」「発注をシステムで管理すること」「請求書を自動で作ることです！」が表示され、「攻めの投資」の「製法をレシピ管理で共有する」に、「IT投資すべき業務」「パンの製法を決める業務」「製法を登録できるシステムを導入する」「味の工夫を全員で再現するため」「誰が作っても同じ味になる」、「検討していただきたいITサービス」のリンク先が「https://example.com/products/recipe」の「テストレシピ管理」、「導入前に確認すること」「原価の計算に対応できるか確認してください」が表示され、「守りの投資」に順に「発注をシステムで管理する」「請求書を自動で作る」が表示され、「発注をシステムで管理する」に「検討していただきたいITサービス」が無く、「請求書を自動で作る」に「テスト請求書」が表示され、「テストレシピ管理を店頭で接客するにも使う」「店頭でアレルギーの情報を確認する」「確認できなかった一部の」が表示される",
        },
        {
          When: ["診断結果画面を再読み込みする"],
          Then: "事業部門のシステム化状況の表で、「原材料を発注する」は提案対象、強み評価なし、システム化状況0、「パンの製法を決める」は提案対象、強み3、システム化状況32、「店頭で接客する」は強み0、システム化状況0。間接部門のシステム化状況の表で、順に「勤怠管理」は困りごとなし、システム化状況60、「請求書発行」は提案対象、困り度合い2、システム化状況16と表示される",
        },
        {
          When: ["診断結果画面で「結果をPDFで保存」を押す"],
          Then: "ブラウザの印刷が1回求められる",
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
      const orderingAnswer = division.getByRole("region", { name: "原材料を発注するの回答" });
      const bakingAnswer = division.getByRole("region", { name: "パンの製法を決めるの回答" });
      const bakingDetail = bakingAnswer.getByRole("textbox", { name: "具体的な工夫" });
      const servingAnswer = division.getByRole("region", { name: "店頭で接客するの回答" });
      const unansweredInDivision = division.getByRole("link", { name: "未回答の質問" });
      const invoice = indirect.getByRole("region", { name: "請求書発行の回答" });
      const attendance = indirect.getByRole("region", { name: "勤怠管理の回答" });
      const invoiceSelection = indirect.getByRole("checkbox", { name: "請求書発行" });
      const attendanceSelection = indirect.getByRole("checkbox", { name: "勤怠管理" });
      const unansweredInIndirect = indirect.getByRole("link", { name: "未回答の質問" });
      const nextInIndirect = indirect.getByRole("button", { name: "次へ →", exact: true });
      const cost = findInputScreen(page, "コスト");
      const backInCost = cost.getByRole("button", { name: "← 戻る", exact: true });
      const invoiceBurden = cost.getByRole("slider", { name: "請求書発行" });
      const attendanceBurden = cost.getByRole("slider", { name: "勤怠管理" });
      const orderingBurden = cost.getByRole("slider", { name: "原材料を発注する" });

      await test.step("ステップ 1", async () => {
        await page.goto(appUrl);

        const startButtons = page.getByRole("button", { name: "診断を始める" });
        await expect(startButtons).toHaveCount(2);
        await expect(startButtons.nth(0)).toBeEnabled();
        await expect(startButtons.nth(1)).toBeEnabled();
      });

      await test.step("ステップ 2", async () => {
        await page.getByRole("button", { name: "診断を始める" }).first().click();
        await nextInOverview.click();

        await expect(overview.getByText("小分類を選択してください")).toBeVisible();
      });

      await test.step("ステップ 3", async () => {
        await overview.getByRole("searchbox", { name: "小分類の検索", exact: true }).fill("ベーカリー");
        await overview
          .getByRole("combobox", { name: "小分類" })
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

        await expect(orderingAnswer).toBeVisible();
        await expect(bakingAnswer).toBeVisible();
        await expect(servingAnswer).toBeVisible();
        await expect(orderingAnswer.getByRole("radio", { name: "ある", exact: true })).not.toBeChecked();
        await expect(orderingAnswer.getByRole("radio", { name: "ない", exact: true })).not.toBeChecked();
        await expect(division.getByText("0/3 回答済み")).toBeVisible();
        await expect(nextInDivision).toBeDisabled();
      });

      await test.step("ステップ 6", async () => {
        await orderingAnswer.getByRole("radio", { name: "ある", exact: true }).check();
        await orderingAnswer
          .getByRole("textbox", { name: "どのようなことに困っていますか？" })
          .fill("発注を紙で管理していて漏れる");

        await expect(division.getByText("1/3 回答済み")).toBeVisible();
        await expect(orderingAnswer.getByRole("textbox", { name: "どのようなことに困っていますか？" })).toHaveValue(
          "発注を紙で管理していて漏れる",
        );
        await expect(
          bakingAnswer.getByText("パンの製法を決めるのプロセスで、国産小麦の味を生かすために何を工夫していますか"),
        ).toBeVisible();
        await expect(bakingAnswer.getByRole("radio", { name: "工夫がある", exact: true })).not.toBeChecked();
        await expect(bakingAnswer.getByRole("radio", { name: "工夫は特にない", exact: true })).not.toBeChecked();
        await expect(bakingDetail).not.toBeVisible();
      });

      await test.step("ステップ 7", async () => {
        await unansweredInDivision.click();

        await expect(bakingAnswer.getByRole("radio", { name: "工夫がある", exact: true })).toBeFocused();
      });

      await test.step("ステップ 8", async () => {
        await bakingAnswer.getByRole("radio", { name: "工夫がある", exact: true }).check();
        await bakingDetail.fill("毎朝、気温に合わせて発酵時間を変える");
        await enterSystemPercent(bakingAnswer, "40");
        await bakingAnswer.getByRole("checkbox", { name: "システムのデータを分析している" }).check();
        await servingAnswer.getByRole("radio", { name: "工夫は特にない", exact: true }).check();

        await expect(division.getByText("3/3 回答済み")).toBeVisible();
        await expect(servingAnswer.getByRole("textbox", { name: "具体的な工夫" })).not.toBeVisible();
        await expect(unansweredInDivision).not.toBeVisible();
        await expect(nextInDivision).toBeEnabled();
      });

      await test.step("ステップ 9", async () => {
        await page.reload();

        await expect(bakingDetail).toHaveValue("毎朝、気温に合わせて発酵時間を変える");
        await expect(bakingAnswer.getByRole("spinbutton", { name: "システム", exact: true })).toHaveValue("40");
        await expect(division.getByText("3/3 回答済み")).toBeVisible();
      });

      await test.step("ステップ 10", async () => {
        await bakingDetail.clear();

        await expect(division.getByText("2/3 回答済み")).toBeVisible();
        await expect(unansweredInDivision).toBeVisible();
        await expect(nextInDivision).toBeDisabled();
      });

      await test.step("ステップ 11", async () => {
        await unansweredInDivision.click();

        await expect(bakingDetail).toBeFocused();
      });

      await test.step("ステップ 12", async () => {
        await bakingDetail.fill("毎朝、気温に合わせて発酵時間を変える");

        await expect(division.getByText("3/3 回答済み")).toBeVisible();
        await expect(nextInDivision).toBeEnabled();
      });

      await test.step("ステップ 13", async () => {
        await nextInDivision.click();
        await invoiceSelection.check();
        await attendanceSelection.check();

        await expect(invoice).toBeVisible();
        await expect(attendance).toBeVisible();
        await expect(indirect.getByText("0/2 回答済み")).toBeVisible();
        await expect(nextInIndirect).toBeDisabled();
      });

      await test.step("ステップ 14", async () => {
        await invoice.getByRole("radio", { name: "ある" }).check();
        await invoice
          .getByRole("textbox", { name: "どのようなことに困っていますか？" })
          .fill("請求書を手作業で作っている");
        await enterSystemPercent(invoice, "20");
        await invoice.getByRole("checkbox", { name: "関連業務とシステムでデータを連携している" }).check();
        await unansweredInIndirect.click();

        await expect(attendance.getByRole("radio", { name: "ある" })).toBeFocused();
      });

      await test.step("ステップ 15", async () => {
        await attendance.getByRole("radio", { name: "ない" }).check();
        await enterSystemPercent(attendance, "100");

        await expect(indirect.getByText("2/2 回答済み")).toBeVisible();
        await expect(unansweredInIndirect).not.toBeVisible();
        await expect(nextInIndirect).toBeEnabled();
      });

      await test.step("ステップ 16", async () => {
        await nextInIndirect.click();

        await expect(cost.getByText("業務にかかる人手・時間")).toBeVisible();
      });

      await test.step("ステップ 17", async () => {
        await invoiceBurden.fill("50");
        await attendanceBurden.fill("90");
        await orderingBurden.fill("80");

        await expect(invoiceBurden).toHaveValue("50");
        await expect(attendanceBurden).toHaveValue("90");
        await expect(orderingBurden).toHaveValue("80");
      });

      await test.step("ステップ 18", async () => {
        await backInCost.click();

        await expect(invoiceSelection).toBeChecked();
        await expect(attendanceSelection).toBeChecked();
        await expect(indirect.getByText("2/2 回答済み")).toBeVisible();
      });

      await test.step("ステップ 19", async () => {
        await attendanceSelection.uncheck();

        await expect(indirect.getByText("1/1 回答済み")).toBeVisible();
        await expect(nextInIndirect).toBeEnabled();
      });

      await test.step("ステップ 20", async () => {
        await nextInIndirect.click();

        await expect(cost.getByRole("slider")).toHaveCount(2);
        await expect(invoiceBurden).toHaveValue("50");
        await expect(orderingBurden).toHaveValue("80");
        await expect(attendanceBurden).not.toBeVisible();
      });

      await test.step("ステップ 21", async () => {
        await page.reload();

        await expect(invoiceBurden).toHaveValue("50");
        await expect(orderingBurden).toHaveValue("80");
      });

      await test.step("ステップ 22", async () => {
        await backInCost.click();
        await attendanceSelection.check();

        await expect(attendance.getByRole("radio", { name: "ない", exact: true })).toBeChecked();
        await expect(attendance.getByRole("spinbutton", { name: "システム", exact: true })).toHaveValue("100");
        await expect(indirect.getByText("2/2 回答済み")).toBeVisible();
      });

      await test.step("ステップ 23", async () => {
        await nextInIndirect.click();

        await expect(invoiceBurden).toHaveValue("50");
        await expect(attendanceBurden).toHaveValue("90");
        await expect(orderingBurden).toHaveValue("80");
      });

      const proposalPage = page.getByRole("region", { name: "攻めの投資、守りの投資" });

      await test.step("ステップ 24", async () => {
        await cost.getByRole("button", { name: "診断する" }).click();

        await expect(proposalPage.getByText("貴社がやるべきDXは")).toBeVisible();
        await expect(proposalPage).toContainText(
          /製法をレシピ管理で共有すること[\s\S]*発注をシステムで管理すること[\s\S]*請求書を自動で作ることです！/,
        );
        const offense = proposalPage
          .locator("section")
          .filter({ has: page.getByRole("heading", { name: /攻めの投資/ }) });
        const defense = proposalPage
          .locator("section")
          .filter({ has: page.getByRole("heading", { name: /守りの投資/ }) });
        const baking = offense
          .getByRole("article")
          .filter({ has: page.getByRole("heading", { name: "製法をレシピ管理で共有する" }) });
        await expect(baking.getByText("IT投資すべき業務")).toBeVisible();
        await expect(baking.getByText("パンの製法を決める業務")).toBeVisible();
        await expect(baking.getByText("製法を登録できるシステムを導入する")).toBeVisible();
        await expect(baking.getByText("味の工夫を全員で再現するため")).toBeVisible();
        await expect(baking.getByText("誰が作っても同じ味になる")).toBeVisible();
        await expect(baking.getByText("検討していただきたいITサービス")).toBeVisible();
        await expect(baking.getByRole("link", { name: "テストレシピ管理" })).toHaveAttribute(
          "href",
          "https://example.com/products/recipe",
        );
        await expect(baking.getByText("導入前に確認すること")).toBeVisible();
        await expect(baking.getByText("原価の計算に対応できるか確認してください")).toBeVisible();
        await expect(defense.getByRole("heading", { level: 3 })).toHaveText([
          "発注をシステムで管理する",
          "請求書を自動で作る",
        ]);
        const ordering = defense
          .getByRole("article")
          .filter({ has: page.getByRole("heading", { name: "発注をシステムで管理する" }) });
        await expect(ordering.getByText("検討していただきたいITサービス")).toHaveCount(0);
        const invoiceProposal = defense
          .getByRole("article")
          .filter({ has: page.getByRole("heading", { name: "請求書を自動で作る" }) });
        await expect(invoiceProposal.getByText("テスト請求書")).toBeVisible();
        await expect(proposalPage.getByText("テストレシピ管理を店頭で接客するにも使う")).toBeVisible();
        await expect(proposalPage.getByText("店頭でアレルギーの情報を確認する")).toBeVisible();
        await expect(proposalPage.getByText("確認できなかった一部の")).toBeVisible();
      });

      await test.step("ステップ 25", async () => {
        await page.reload();

        await expect(proposalPage).toBeVisible();
        const businessResults = page.getByRole("region", { name: /事業部門のシステム化状況/ });
        const indirectResults = page.getByRole("region", { name: /間接部門のシステム化状況/ });
        const orderingRow = businessResults
          .getByRole("row")
          .filter({ has: page.getByRole("rowheader", { name: "原材料を発注する" }) });
        await expect(orderingRow).toContainText("（提案の対象）");
        await expect(orderingRow).toContainText("評価なし");
        await expect(orderingRow.getByRole("cell", { name: "0", exact: true })).toBeVisible();
        const bakingRow = businessResults
          .getByRole("row")
          .filter({ has: page.getByRole("rowheader", { name: "パンの製法を決める" }) });
        await expect(bakingRow).toContainText("（提案の対象）");
        await expect(bakingRow.getByRole("img", { name: "自社の強み、3点中3点" })).toBeVisible();
        await expect(bakingRow.getByRole("cell", { name: "32", exact: true })).toBeVisible();
        const servingRow = businessResults
          .getByRole("row")
          .filter({ has: page.getByRole("rowheader", { name: "店頭で接客する" }) });
        await expect(servingRow.getByRole("img", { name: "自社の強み、3点中0点" })).toBeVisible();
        await expect(servingRow.getByRole("cell", { name: "0", exact: true })).toBeVisible();
        const indirectRows = indirectResults.getByRole("row").filter({ has: page.getByRole("rowheader") });
        await expect(indirectRows.getByRole("rowheader")).toHaveText(["勤怠管理", /請求書発行/]);
        const attendanceRow = indirectRows.nth(0);
        const attendanceIssue = attendanceRow.getByRole("cell", { name: "困りごとなし", exact: true });
        await expect(attendanceIssue).toBeVisible();
        await expect(attendanceIssue.getByText("—", { exact: true })).toBeVisible();
        await expect(attendanceRow.getByRole("cell", { name: "60", exact: true })).toBeVisible();
        const invoiceRow = indirectRows.nth(1);
        await expect(invoiceRow).toContainText("（提案の対象）");
        await expect(invoiceRow.getByRole("img", { name: "困り度合い、3点中2点" })).toBeVisible();
        await expect(invoiceRow.getByRole("cell", { name: "16", exact: true })).toBeVisible();
      });

      await test.step("ステップ 26", async () => {
        await page.getByRole("button", { name: "結果をPDFで保存" }).click();

        await expect(page.locator("html")).toHaveAttribute("data-print-request-count", "1");
      });
    },
  );
});
