import { screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";

/** ホーム画面で、プライバシーポリシーを開く。 */
export async function openPrivacyPolicy(user: UserEvent): Promise<void> {
  await user.click(screen.getByRole("button", { name: "プライバシーポリシー" }));
}

/** プライバシーポリシー画面で、ホーム画面に戻る。 */
export async function returnToHomeFromPrivacyPolicy(user: UserEvent): Promise<void> {
  await user.click(await screen.findByRole("button", { name: "ホーム画面に戻る" }));
}
