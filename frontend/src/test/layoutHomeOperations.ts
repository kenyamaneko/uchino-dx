import { expect, type Page } from "@playwright/test";
import { API_PATHS } from "@uchino-dx/api-contract";
import { buildQuestionsFixture } from "./fixtures";

const QUESTIONS_URL = `**${API_PATHS.questions}`;

/** ホーム画面で、プライバシーポリシーを開く。 */
export async function openPrivacyPolicy(page: Page): Promise<void> {
  await page.getByRole("button", { name: "プライバシーポリシー" }).click();
  await expect(page.getByRole("heading", { name: "プライバシーポリシー" })).toBeVisible();
}

/** 質問の生成の応答から、指定した固有プロセスと強みの質問を除く。mockApi の後に呼ぶと、mockApi の応答より優先される。 */
export async function omitQuestionOf(page: Page, processId: string, strength: string): Promise<void> {
  await page.route(QUESTIONS_URL, (route) =>
    route.fulfill({
      json: {
        questions: buildQuestionsFixture(strength).questions.filter((question) => question.processId !== processId),
      },
    }),
  );
}
