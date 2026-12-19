import { expect, type Page } from "@playwright/test";
import { API_ERROR_STATUS, API_PATHS, type DailyLimitStatusResponse } from "@uchino-dx/api-contract";
import { dailyLimitStatusFailureFixture } from "./dailyLimitFixtures";
import { createDeferred } from "./deferred";
import { buildQuestionsFixture, dailyLimitStatusFixture } from "./fixtures";

const DAILY_LIMIT_STATUS_URL = `**${API_PATHS.dailyLimitStatus}`;
const QUESTIONS_URL = `**${API_PATHS.questions}`;

/** ホーム画面で、プライバシーポリシーを開く。 */
export async function openPrivacyPolicy(page: Page): Promise<void> {
  await page.getByRole("button", { name: "プライバシーポリシー" }).click();
  await expect(page.getByRole("heading", { name: "プライバシーポリシー" })).toBeVisible();
}

/** ホーム画面の受付状況の案内が、確認中でなくなるまで待つ。 */
export async function waitForDailyLimitStatusCheck(page: Page): Promise<void> {
  await expect(page.getByText(/確認しています/)).toHaveCount(0);
}

/** 利用上限の確認に、指定した応答を返す。mockApi の後に呼ぶと、mockApi の応答より優先される。 */
export async function respondToDailyLimitStatusWith(page: Page, response: DailyLimitStatusResponse): Promise<void> {
  await page.route(DAILY_LIMIT_STATUS_URL, (route) => route.fulfill({ json: response }));
}

/** 利用上限の確認を、ステータス 500 のエラーにする。 */
export async function failDailyLimitStatus(page: Page): Promise<void> {
  await page.route(DAILY_LIMIT_STATUS_URL, (route) =>
    route.fulfill({ status: API_ERROR_STATUS.internal_error, json: dailyLimitStatusFailureFixture }),
  );
}

/** 利用上限の確認の応答を、返す時点をテストが決められるようにする。返した応答は、上限に達していないことを示す。 */
export async function holdDailyLimitStatus(page: Page): Promise<{ readonly release: () => void }> {
  const released = createDeferred();
  await page.route(DAILY_LIMIT_STATUS_URL, async (route) => {
    await released.promise;
    await route.fulfill({ json: dailyLimitStatusFixture });
  });
  return { release: () => released.resolve() };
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
