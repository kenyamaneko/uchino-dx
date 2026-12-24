import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { assert, expect } from "vitest";

/** ホーム画面で、診断を始める。 */
export async function startDiagnosis(user: UserEvent): Promise<void> {
  const [firstButton] = screen.getAllByRole("button", { name: "診断を始める" });
  assert(firstButton !== undefined);
  await waitFor(() => expect(firstButton).toHaveProperty("disabled", false));
  await user.click(firstButton);
}

/** 入力画面で、次のステップへ進む。 */
export async function clickNext(user: UserEvent): Promise<void> {
  await user.click(screen.getByRole("button", { name: "次へ →" }));
}

/** 事業概要で、「小分類」の候補から選ぶ。 */
export async function selectBusiness(user: UserEvent, optionName: string): Promise<void> {
  const select = await screen.findByRole("combobox", { name: "小分類" });
  await user.selectOptions(select, within(select).getByRole("option", { name: optionName }));
}

/** 事業概要で、強みの入力欄に入力する。 */
export async function enterStrength(user: UserEvent, label: string, text: string): Promise<void> {
  await user.type(await screen.findByLabelText(label), text);
}

/** 選択肢のチェックボックスを選ぶ。 */
export async function checkOption(user: UserEvent, name: string): Promise<void> {
  await user.click(await screen.findByRole("checkbox", { name }));
}
