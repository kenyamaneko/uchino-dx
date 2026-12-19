import { expect, type Page } from "@playwright/test";

/** ホーム画面で、プライバシーポリシーを開く。 */
export async function openPrivacyPolicy(page: Page): Promise<void> {
  await page.getByRole("button", { name: "プライバシーポリシー" }).click();
  await expect(page.getByRole("heading", { name: "プライバシーポリシー" })).toBeVisible();
}
