import { expect, type Page } from "@playwright/test";
import { INDIRECT_TASK_NAMES } from "./diagnosisOperations";

const FIRST_STRENGTH_LABEL = "1つ目（必須）";
const SECOND_STRENGTH_LABEL = "2つ目";
const UNKNOWN_ANSWER = "わからない・特になし";
const VALUE_CREATION_TASKS = [
  "加工方法を決定する",
  "工数を見積もり、納期を回答する",
  "設備・作業を割り当てる",
] as const;
const RECORD_TASK = "加工・検査実績を記録する";
const HOUSE_TASKS = ["元請として請負契約を結ぶ", "下請として請負内容を確認する", "現場の工程を管理する"] as const;

/** ホーム画面を開く。 */
export async function openHome(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "診断を始める" })).toBeVisible();
}

/** ホーム画面で、診断を始める。 */
export async function startDiagnosis(page: Page): Promise<void> {
  await page.getByRole("button", { name: "診断を始める" }).click();
  await expect(page.getByRole("heading", { name: "事業概要" })).toBeVisible();
}

/** 入力画面で、次のステップへ進む。 */
export async function clickNext(page: Page): Promise<void> {
  await page.getByRole("button", { name: "次へ →" }).click();
}

/** 事業概要で、ビジネスの候補から選ぶ。 */
export async function selectBusiness(page: Page, optionLabel: string): Promise<void> {
  await page.getByRole("combobox", { name: "ビジネスの候補" }).selectOption({ label: optionLabel });
}

/** 金属加工を選び、強み『短納期』を入力して、事業部門の業務を4件すべて選ぶ。 */
export async function completeMetalOverview(page: Page): Promise<void> {
  await selectBusiness(page, "金属加工 — 製造業");
  await page.getByLabel(FIRST_STRENGTH_LABEL).fill("短納期");
  for (const name of [...VALUE_CREATION_TASKS, RECORD_TASK]) {
    await page.getByRole("checkbox", { name, exact: true }).check();
  }
}

/** 住宅建築を選び、強み2つと受注形態『元請』『下請』を入力して、事業部門の業務を3件すべて選ぶ。 */
export async function completeHouseOverview(page: Page): Promise<void> {
  await selectBusiness(page, "住宅建築 — 建設業");
  await page.getByLabel(FIRST_STRENGTH_LABEL).fill("短納期で現場を仕上げられること");
  await page.getByLabel(SECOND_STRENGTH_LABEL).fill("小さな修繕にも対応すること");
  await page.getByRole("checkbox", { name: "元請", exact: true }).check();
  await page.getByRole("checkbox", { name: "下請", exact: true }).check();
  for (const name of HOUSE_TASKS) {
    await page.getByRole("checkbox", { name, exact: true }).check();
  }
}

/** 事業部門で、省力化の業務『加工・検査実績を記録する』を開く。 */
export async function openRecordTask(page: Page): Promise<void> {
  await page.getByRole("button", { name: `${RECORD_TASK}、未回答` }).click();
  await expect(page.getByRole("heading", { name: RECORD_TASK, level: 3 })).toBeVisible();
}

/** 事業部門で、価値創出の業務を開く。 */
export async function openValueCreationTask(page: Page, name: string): Promise<void> {
  await page.getByRole("button", { name: `${name}、未回答` }).click();
  await expect(page.getByLabel("具体的な工夫")).toBeVisible();
}

/** 事業部門の4業務すべてに回答して、間接部門へ進む。 */
export async function completeMetalDivision(page: Page): Promise<void> {
  for (const name of VALUE_CREATION_TASKS) {
    await page.getByRole("button", { name: `${name}、未回答` }).click();
    await page.getByLabel("回答の選択").selectOption(UNKNOWN_ANSWER);
  }
  await page.getByRole("button", { name: `${RECORD_TASK}、未回答` }).click();
  await page.getByRole("radio", { name: "ない" }).check();
  await clickNext(page);
  await expect(page.getByRole("heading", { name: "間接部門" })).toBeVisible();
}

/** 間接部門で、間接業務『請求・入金確認』『給与計算』『経費精算』を選ぶ。 */
export async function selectIndirectTasks(page: Page): Promise<void> {
  for (const name of INDIRECT_TASK_NAMES) {
    await page.getByRole("checkbox", { name, exact: true }).check();
  }
  await expect(page.getByRole("region", { name: `${INDIRECT_TASK_NAMES[2]}の回答` })).toBeVisible();
}

/** 間接部門で、選んだ間接業務すべての困りごとに『ない』を選ぶ。 */
export async function answerIndirectTasksAsNoIssue(page: Page): Promise<void> {
  for (const name of INDIRECT_TASK_NAMES) {
    await page
      .getByRole("region", { name: `${name}の回答` })
      .getByRole("radio", { name: "ない" })
      .check();
  }
}

/** 間接部門で、診断する。 */
export async function submitDiagnosis(page: Page): Promise<void> {
  await page.getByRole("button", { name: "診断する" }).click();
}
