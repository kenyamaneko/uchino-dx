import { expect } from "@playwright/test";
import { test } from "./localScenarioTest";
import { findInputScreen } from "./screenOperations";
import { defineCase } from "./testCase";

const BLENDING_PROCESS_ID = "01900000-0000-7000-8000-000000000631";

test.describe("[リカバリーテスト]AI の処理の失敗", () => {
  defineCase(
    test,
    {
      steps: [
        {
          Given: "AI を利用できないとき",
          When: [
            "ホーム画面で「診断を始める」を押す",
            "事業概要の「小分類」で「テストボード製造 — 製造業」を選ぶ",
            "事業概要で「配合を決める」を選ぶ",
            "事業概要の「1つ目（必須）」に「均一な品質」を入力する",
            "事業概要で「次へ →」を押す",
          ],
          Then: "事業概要に「AIによる処理に失敗しました」が表示され、「1つ目（必須）」の「均一な品質」と「配合を決める」の選択は残る",
        },
        {
          When: ["AI を利用できるようにする", "事業概要で「次へ →」を押す"],
          Then: "事業部門に質問「配合を決めるのプロセスで、均一な品質のために何を工夫していますか」が表示され、「AIによる処理に失敗しました」は表示されない",
        },
        {
          When: [
            "AI から使える回答を得られないようにする",
            "事業部門で「工夫がある」を選ぶ",
            "事業部門の「具体的な工夫」に「湿度で水の量を変える」を入力する",
            "事業部門で「次へ →」を押す",
            "間接部門で「次へ →」を押す",
            "コストで「診断する」を押す",
          ],
          Then: "コストに「AIの回答を確認できませんでした」が表示される",
        },
        {
          When: ["AI から使える回答を得られるようにする", "コストで「診断する」を押す"],
          Then: "診断結果画面に「配合を記録して共有することです！」と「配合を決める」の「3点中3点」が表示され、「AIの回答を確認できませんでした」は表示されず、「診断する」を押した後に AI に届いたコア度の採点の要求に「均一な品質」と「湿度で水の量を変える」が含まれる",
        },
      ],
    },
    async ({ page, appUrl, claude }) => {
      claude.answers = {
        questions: {
          [BLENDING_PROCESS_ID]: {
            question: "配合を決めるのプロセスで、均一な品質のために何を工夫していますか",
            answerExample: "原料の水分を量ってから水の量を決める",
          },
        },
        coreness: { [BLENDING_PROCESS_ID]: 3 },
        targetProposals: { [BLENDING_PROCESS_ID]: { summary: "配合を記録して共有する" } },
      };
      const overview = findInputScreen(page, "事業概要");
      const division = findInputScreen(page, "事業部門");
      const indirect = findInputScreen(page, "間接部門");
      const cost = findInputScreen(page, "コスト");
      const nextInOverview = overview.getByRole("button", { name: "次へ →", exact: true });
      const diagnoseButton = cost.getByRole("button", { name: "診断する" });

      await test.step("ステップ 1", async () => {
        claude.availability = "unavailable";
        await page.goto(appUrl);
        await page.getByRole("button", { name: "診断を始める" }).first().click();
        await overview.getByRole("combobox", { name: "小分類" }).selectOption({ label: "テストボード製造 — 製造業" });
        await overview.getByRole("checkbox", { name: "配合を決める" }).check();
        await overview.getByRole("textbox", { name: "1つ目（必須）" }).fill("均一な品質");
        await nextInOverview.click();

        await expect(overview.getByText("AIによる処理に失敗しました")).toBeVisible();
        await expect(overview.getByRole("textbox", { name: "1つ目（必須）" })).toHaveValue("均一な品質");
        await expect(overview.getByRole("checkbox", { name: "配合を決める" })).toBeChecked();
      });

      await test.step("ステップ 2", async () => {
        claude.availability = "available";
        await nextInOverview.click();

        await expect(
          division.getByText("配合を決めるのプロセスで、均一な品質のために何を工夫していますか"),
        ).toBeVisible();
        await expect(page.getByText("AIによる処理に失敗しました")).toHaveCount(0);
      });

      await test.step("ステップ 3", async () => {
        claude.availability = "unusable";
        await division.getByRole("radio", { name: "工夫がある", exact: true }).check();
        await division.getByRole("textbox", { name: "具体的な工夫" }).fill("湿度で水の量を変える");
        await division.getByRole("button", { name: "次へ →", exact: true }).click();
        await indirect.getByRole("button", { name: "次へ →", exact: true }).click();
        await diagnoseButton.click();

        await expect(cost.getByText("AIの回答を確認できませんでした")).toBeVisible();
      });

      await test.step("ステップ 4", async () => {
        claude.availability = "available";
        const requestCountBeforeDiagnosis = claude.receivedRequests.length;
        await diagnoseButton.click();

        await expect(page.getByText("配合を記録して共有することです！")).toBeVisible();
        const blendingRow = page
          .getByRole("row")
          .filter({ has: page.getByRole("rowheader", { name: "配合を決める" }) });
        await expect(blendingRow.getByRole("img", { name: "自社の強み、3点中3点" })).toBeVisible();
        await expect(page.getByText("AIの回答を確認できませんでした")).toHaveCount(0);
        const scoringRequestBodies = claude.receivedRequests
          .slice(requestCountBeforeDiagnosis)
          .filter((request) => request.kind === "scores")
          .map((request) => request.body)
          .join("\n");
        expect(scoringRequestBodies).toContain("均一な品質");
        expect(scoringRequestBodies).toContain("湿度で水の量を変える");
      });
    },
  );
});
