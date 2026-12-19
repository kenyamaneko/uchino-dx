import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { expect } from "vitest";

/** ホーム画面で、診断を始める。 */
export async function startDiagnosis(user: UserEvent): Promise<void> {
  const startButton = screen.getByRole("button", { name: "診断を始める" });
  await waitFor(() => expect(startButton).toHaveProperty("disabled", false));
  await user.click(startButton);
}

/** 入力画面で、次のステップへ進む。 */
export async function clickNext(user: UserEvent): Promise<void> {
  await user.click(screen.getByRole("button", { name: "次へ →" }));
}

/** 事業概要で、ビジネスの候補から選ぶ。 */
export async function selectBusiness(user: UserEvent, optionName: string): Promise<void> {
  const select = await screen.findByRole("combobox", { name: "ビジネスの候補" });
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

/** 金属加工を選び、強み『短納期』を入力して、事業部門の業務を4件すべて選ぶ。 */
export async function completeMetalOverview(user: UserEvent): Promise<void> {
  await selectBusiness(user, "金属加工 — 製造業");
  await enterStrength(user, "1つ目（必須）", "短納期");
  for (const name of [
    "加工方法を決定する",
    "工数を見積もり、納期を回答する",
    "設備・作業を割り当てる",
    "加工・検査実績を記録する",
  ]) {
    await checkOption(user, name);
  }
}

/** 事業部門の価値創出の業務に『わからない・特になし』と答える。 */
export async function answerCurrentValueCreationAsUnknown(user: UserEvent): Promise<void> {
  const select = await screen.findByRole("combobox", { name: "回答の選択" });
  await user.selectOptions(select, "わからない・特になし");
}

/** 事業部門の省力化の業務に、困りごとが『ない』と答える。 */
export async function answerCurrentLaborSavingAsNoIssue(user: UserEvent): Promise<void> {
  await user.click(await screen.findByRole("radio", { name: "ない" }));
}

/** 事業部門の4業務すべてに回答して、間接部門へ進む。 */
export async function completeMetalDivision(user: UserEvent): Promise<void> {
  await screen.findByRole("heading", { name: "事業部門" });
  for (const name of ["加工方法を決定する", "工数を見積もり、納期を回答する", "設備・作業を割り当てる"]) {
    await user.click(await screen.findByRole("button", { name: `${name}、未回答` }));
    await answerCurrentValueCreationAsUnknown(user);
  }
  await user.click(await screen.findByRole("button", { name: "加工・検査実績を記録する、未回答" }));
  await answerCurrentLaborSavingAsNoIssue(user);
  await clickNext(user);
  await waitFor(() => expect(screen.getByRole("heading", { name: "間接部門" })).toBeTruthy());
}

/** 間接部門で、間接業務を選び、困りごとが『ない』と答える。 */
export async function answerIndirectTasksAsNoIssue(user: UserEvent, names: readonly string[]): Promise<void> {
  for (const name of names) {
    await checkOption(user, name);
    const section = await screen.findByRole("region", { name: `${name}の回答` });
    await user.click(within(section).getByRole("radio", { name: "ない" }));
  }
}

/** ホームから、金属加工の入力を最後まで行って診断を送る。選ぶ間接業務は引数で指定し、指定しなければ選ばない。診断結果が出るまでは待たない。 */
export async function submitMetalDiagnosis(user: UserEvent, indirectTaskNames: readonly string[] = []): Promise<void> {
  await startDiagnosis(user);
  await completeMetalOverview(user);
  await clickNext(user);
  await completeMetalDivision(user);
  await screen.findByRole("checkbox", { name: "請求・入金確認" });
  await answerIndirectTasksAsNoIssue(user, indirectTaskNames);
  await user.click(screen.getByRole("button", { name: "診断する" }));
}

/** ホームから、金属加工の入力を最後まで行って診断を送り、診断結果の『攻めの投資』が出るまで待つ。間接部門は選ばない。 */
export async function completeMetalDiagnosis(user: UserEvent): Promise<void> {
  await submitMetalDiagnosis(user);
  await screen.findByRole("heading", { name: "攻めの投資" });
}
