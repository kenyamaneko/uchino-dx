import type { Locator, Page } from "@playwright/test";

/** 事業概要・事業部門・間接部門・コストの画面の領域。 */
export function findInputScreen(page: Page, name: "事業概要" | "事業部門" | "間接部門" | "コスト"): Locator {
  return page.getByRole("region", { name, exact: true });
}

/** システム化状況の数値欄「システム」に割合を入力して、確定する。 */
export async function enterSystemPercent(scope: Locator, percent: string): Promise<void> {
  const field = scope.getByRole("spinbutton", { name: "システム", exact: true });
  await field.fill(percent);
  await field.press("Enter");
}
