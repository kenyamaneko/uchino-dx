import { expect } from "@playwright/test";
import type { ClaudeAnswers } from "./claudeMockServer";
import { test } from "./localScenarioTest";
import { findInputScreen } from "./screenOperations";
import { defineCase } from "./testCase";

const BLENDING_PROCESS_ID = "01900000-0000-7000-8000-000000000631";

const CLAUDE_ANSWERS: ClaudeAnswers = {
  questions: {
    [BLENDING_PROCESS_ID]: {
      question: "配合を決めるのプロセスで、均一な品質のために何を工夫していますか",
      answerExample: "原料の水分を量ってから水の量を決める",
    },
  },
};

test.describe("[シナリオテスト]全体の利用上限に達した日に診断できないことを知る", () => {
  test.use({ usageLimits: { total: 1, perClient: 10 } });

  defineCase(
    test,
    {
      steps: [
        {
          Given: "全体の利用上限が 1 回で、本日、誰も質問の生成・診断の送信を行っていないとき",
          When: [
            "ホーム画面で「診断を始める」を押す",
            "事業概要の検索欄「小分類の検索」に「ボード」を入力する",
            "事業概要の「小分類」で「テストボード製造 — 製造業」を選ぶ",
          ],
          Then: "事業概要に形態の選択欄は無く、業務「配合を決める」「出荷を手配する」が表示される",
        },
        {
          When: [
            "事業概要で「配合を決める」を選ぶ",
            "事業概要の「1つ目（必須）」に「均一な品質」を入力する",
            "事業概要で「次へ →」を押す",
          ],
          Then: "事業部門に質問「配合を決めるのプロセスで、均一な品質のために何を工夫していますか」が表示される",
        },
        {
          When: [
            "事業部門で「工夫は特にない」を選ぶ",
            "事業部門で「次へ →」を押す",
            "間接部門で間接業務を選ばずに「次へ →」を押す",
          ],
          Then: "コストに「人手・時間を比較する業務はありません。」と表示される",
        },
        {
          When: ["コストで「診断する」を押す"],
          Then: "コストに「本日の診断の受付は上限」が表示される",
        },
        {
          When: ["別のタブでホーム画面を開く"],
          Then: "ホーム画面に「本日の診断の受付は上限」が表示され、2つの「診断を始める」ボタンが押せない",
        },
      ],
    },
    async ({ page, context, appUrl, claude }) => {
      claude.answers = CLAUDE_ANSWERS;
      const overview = findInputScreen(page, "事業概要");
      const division = findInputScreen(page, "事業部門");
      const indirect = findInputScreen(page, "間接部門");
      const cost = findInputScreen(page, "コスト");

      await test.step("ステップ 1", async () => {
        await page.goto(appUrl);
        await page.getByRole("button", { name: "診断を始める" }).first().click();
        await overview.getByRole("searchbox", { name: "小分類の検索", exact: true }).fill("ボード");
        await overview.getByRole("combobox", { name: "小分類" }).selectOption({ label: "テストボード製造 — 製造業" });

        await expect(overview.getByRole("checkbox", { name: "配合を決める" })).toBeVisible();
        await expect(overview.getByRole("checkbox", { name: "出荷を手配する" })).toBeVisible();
        await expect(overview.getByText(/貴社が行っている(販売|受注)形態/)).toHaveCount(0);
      });

      await test.step("ステップ 2", async () => {
        await overview.getByRole("checkbox", { name: "配合を決める" }).check();
        await overview.getByRole("textbox", { name: "1つ目（必須）" }).fill("均一な品質");
        await overview.getByRole("button", { name: "次へ →", exact: true }).click();

        await expect(
          division.getByText("配合を決めるのプロセスで、均一な品質のために何を工夫していますか"),
        ).toBeVisible();
      });

      await test.step("ステップ 3", async () => {
        await division.getByRole("radio", { name: "工夫は特にない", exact: true }).check();
        await division.getByRole("button", { name: "次へ →", exact: true }).click();
        await indirect.getByRole("button", { name: "次へ →", exact: true }).click();

        await expect(cost.getByText("人手・時間を比較する業務はありません")).toBeVisible();
      });

      await test.step("ステップ 4", async () => {
        await cost.getByRole("button", { name: "診断する" }).click();

        await expect(cost.getByText("本日の診断の受付は上限")).toBeVisible();
      });

      await test.step("ステップ 5", async () => {
        const anotherTab = await context.newPage();
        await anotherTab.goto(appUrl);

        await expect(anotherTab.getByText("本日の診断の受付は上限")).toBeVisible();
        const startButtons = anotherTab.getByRole("button", { name: "診断を始める" });
        await expect(startButtons).toHaveCount(2);
        await expect(startButtons.nth(0)).toBeDisabled();
        await expect(startButtons.nth(1)).toBeDisabled();
      });
    },
  );
});

test.describe("[シナリオテスト]接続元ごとの利用上限に達した日に診断できないことを知る", () => {
  test.use({ usageLimits: { total: 10, perClient: 1 } });

  defineCase(
    test,
    {
      steps: [
        {
          Given: "接続元ごとの利用上限が 1 回で、本日、この接続元から質問の生成・診断の送信を行っていないとき",
          When: [
            "ホーム画面で「診断を始める」を押す",
            "事業概要の「小分類」で「テストボード製造 — 製造業」を選ぶ",
            "事業概要で「配合を決める」を選ぶ",
            "事業概要の「1つ目（必須）」に「均一な品質」を入力する",
            "事業概要で「次へ →」を押す",
          ],
          Then: "事業部門に質問「配合を決めるのプロセスで、均一な品質のために何を工夫していますか」が表示される",
        },
        {
          When: ["別のタブでホーム画面を開く"],
          Then: "ホーム画面に「この環境からの本日の利用回数が上限」が表示され、2つの「診断を始める」ボタンが押せない",
        },
      ],
    },
    async ({ page, context, appUrl, claude }) => {
      claude.answers = CLAUDE_ANSWERS;
      const overview = findInputScreen(page, "事業概要");

      await test.step("ステップ 1", async () => {
        await page.goto(appUrl);
        await page.getByRole("button", { name: "診断を始める" }).first().click();
        await overview.getByRole("combobox", { name: "小分類" }).selectOption({ label: "テストボード製造 — 製造業" });
        await overview.getByRole("checkbox", { name: "配合を決める" }).check();
        await overview.getByRole("textbox", { name: "1つ目（必須）" }).fill("均一な品質");
        await overview.getByRole("button", { name: "次へ →", exact: true }).click();

        await expect(
          findInputScreen(page, "事業部門").getByText(
            "配合を決めるのプロセスで、均一な品質のために何を工夫していますか",
          ),
        ).toBeVisible();
      });

      await test.step("ステップ 2", async () => {
        const anotherTab = await context.newPage();
        await anotherTab.goto(appUrl);

        await expect(anotherTab.getByText("この環境からの本日の利用回数が上限")).toBeVisible();
        const startButtons = anotherTab.getByRole("button", { name: "診断を始める" });
        await expect(startButtons).toHaveCount(2);
        await expect(startButtons.nth(0)).toBeDisabled();
        await expect(startButtons.nth(1)).toBeDisabled();
      });
    },
  );
});
