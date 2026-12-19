import { screen, waitFor } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { expect } from "vitest";

/** ホーム画面で、プライバシーポリシーを開く。 */
export async function openPrivacyPolicy(user: UserEvent): Promise<void> {
  await user.click(screen.getByRole("button", { name: "プライバシーポリシー" }));
}

/** プライバシーポリシー画面で、ホーム画面に戻る。 */
export async function returnToHomeFromPrivacyPolicy(user: UserEvent): Promise<void> {
  await user.click(await screen.findByRole("button", { name: "ホーム画面に戻る" }));
}

/** ホーム画面の受付状況の案内が、確認中でなくなるまで待つ。 */
export async function waitForDailyLimitStatusCheck(): Promise<void> {
  await waitFor(() => expect(screen.queryByText(/確認しています/)).toBeNull());
}
