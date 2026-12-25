import { expect, test } from "@playwright/test";
import { findInputScreen } from "../scenario/screenOperations";
import { defineCase } from "../scenario/testCase";

// 実際の AI の応答は、設定の既定の待ち時間より長くかかることがあるため、長く待つ。
const AI_ANSWER_TIMEOUT_MS = 180_000;

test.describe("[シナリオテスト]実際の AI で診断を受ける", () => {
  defineCase(
    test,
    {
      steps: [
        {
          Given: "本日の利用上限に達していないとき",
          When: [
            "ホーム画面で「診断を始める」を押す",
            "事業概要の検索欄「小分類の検索」に「石膏ボード製造」を入力する",
            "事業概要の「小分類」で「石膏ボード製造 — 製造業」を選ぶ",
            "事業概要で業務「建築用途に合う厚さ、寸法、製品の性能を決める」を選ぶ",
            "事業概要の「1つ目（必須）」に「用途に合わせた寸法と性能」を入力する",
            "事業概要で「次へ →」を押す",
          ],
          Then: "事業部門に「建築用途に合う厚さ、寸法、製品の性能を決める」で始まる質問が表示される",
        },
        {
          When: [
            "事業部門で「工夫がある」を選ぶ",
            "事業部門の「具体的な工夫」に「施工先の用途を聞いて厚さを決めている」を入力する",
            "事業部門で「次へ →」を押す",
            "間接部門で「勤怠管理」を選ぶ",
            "間接部門の「勤怠管理の回答」で「ある」を選ぶ",
            "間接部門の「勤怠管理の回答」の「どのようなことに困っていますか？」に「打刻を紙で集計している」を入力する",
            "間接部門で「次へ →」を押す",
            "コストの「業務にかかる人手・時間」で勤怠管理の負担の度合いを50にする",
            "コストで「診断する」を押す",
          ],
          Then: "診断結果画面の「守りの投資」に「勤怠管理業務」の提案が表示される",
        },
      ],
    },
    async ({ page }) => {
      const overview = findInputScreen(page, "事業概要");
      const division = findInputScreen(page, "事業部門");
      const indirect = findInputScreen(page, "間接部門");
      const cost = findInputScreen(page, "コスト");

      await test.step("ステップ 1", async () => {
        await page.goto("/");
        await page.getByRole("button", { name: "診断を始める" }).first().click();
        await overview.getByRole("searchbox", { name: "小分類の検索", exact: true }).fill("石膏ボード製造");
        await overview.getByRole("combobox", { name: "小分類" }).selectOption({ label: "石膏ボード製造 — 製造業" });
        await overview.getByRole("checkbox", { name: "建築用途に合う厚さ、寸法、製品の性能を決める" }).check();
        await overview.getByRole("textbox", { name: "1つ目（必須）" }).fill("用途に合わせた寸法と性能");
        await overview.getByRole("button", { name: "次へ →", exact: true }).click();

        await expect(
          division.getByRole("group", { name: /^建築用途に合う厚さ、寸法、製品の性能を決める.+/ }),
        ).toBeVisible({
          timeout: AI_ANSWER_TIMEOUT_MS,
        });
      });

      await test.step("ステップ 2", async () => {
        await division.getByRole("radio", { name: "工夫がある", exact: true }).check();
        await division.getByRole("textbox", { name: "具体的な工夫" }).fill("施工先の用途を聞いて厚さを決めている");
        await division.getByRole("button", { name: "次へ →", exact: true }).click();
        await indirect.getByRole("checkbox", { name: "勤怠管理" }).check();
        const attendance = indirect.getByRole("region", { name: "勤怠管理の回答" });
        await attendance.getByRole("radio", { name: "ある" }).check();
        await attendance
          .getByRole("textbox", { name: "どのようなことに困っていますか？" })
          .fill("打刻を紙で集計している");
        await indirect.getByRole("button", { name: "次へ →", exact: true }).click();
        await cost.getByRole("slider", { name: "勤怠管理" }).fill("50");
        await cost.getByRole("button", { name: "診断する" }).click();

        const defense = page
          .getByRole("region", { name: "攻めの投資、守りの投資" })
          .locator("section")
          .filter({ has: page.getByRole("heading", { name: /守りの投資/ }) });
        await expect(defense.getByText("勤怠管理業務", { exact: true })).toBeVisible({
          timeout: AI_ANSWER_TIMEOUT_MS,
        });
      });
    },
  );
});
