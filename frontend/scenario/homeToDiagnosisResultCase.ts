import { expect, type Locator, type Page } from "@playwright/test";
import { defineScenarioCase, type EnvironmentThens, type ScenarioEnvironment } from "./scenarioCase";

const BUSINESS_OPTION = "石膏ボード製造 — 製造業";
const STRENGTH = "品質が安定している";
const VALUE_CREATION_PROCESS = "建築用途に合う厚さ、寸法、製品の性能を決める";
const INDIRECT_TASK = "給与計算";
const CRAFT_ANSWER = "過去の記録を見直して決めている";
const NO_PROPOSAL_NOTICE = "今回の回答では、提案の対象になる業務はありませんでした。";
const NO_PROPOSAL_NOTICE_PATTERN = /対象になる業務はありませんでした/;
/** 実環境では、結果が出るまでに、診断の中で、AI の呼び出しが Haiku・Sonnet・Sonnet の順に続くため、長めに待つ。 */
const RESULT_TIMEOUT_MS = 180_000;

const THENS_BY_ENVIRONMENT = {
  ローカル: "診断結果の『守りの投資』の見出しが表示される",
  dev環境: `診断結果に、『攻めの投資』の見出しか、『守りの投資』の見出しか、『${NO_PROPOSAL_NOTICE}』のどれかが表示される`,
} as const satisfies EnvironmentThens;

const RESULT_LOCATORS_BY_ENVIRONMENT = {
  ローカル: (page: Page) => page.getByRole("heading", { name: "守りの投資", level: 2 }),
  dev環境: (page: Page) =>
    page
      .getByRole("heading", { name: "攻めの投資", level: 2 })
      .or(page.getByRole("heading", { name: "守りの投資", level: 2 }))
      .or(page.getByText(NO_PROPOSAL_NOTICE_PATTERN)),
} as const satisfies Record<ScenarioEnvironment, (page: Page) => Locator>;

export function defineHomeToDiagnosisResultCase(): void {
  defineScenarioCase(
    {
      環境: ["ローカル", "dev環境"],
      正常異常: "正常系",
      steps: [
        {
          When: ["ホーム画面を開く", "ホーム画面で、『診断を始める』を押す"],
          Then: "診断の入力画面の事業概要が表示される",
        },
        {
          When: [
            `事業概要で、ビジネス『${BUSINESS_OPTION}』を選ぶ`,
            `事業概要で、強みの1つ目に『${STRENGTH}』を入力する`,
            `事業概要で、事業部門の業務『${VALUE_CREATION_PROCESS}』を選ぶ`,
            "事業概要で、『次へ →』を押す",
          ],
          Then: "診断の入力画面の事業部門が表示される",
        },
        {
          When: [
            `事業部門で、価値創出の業務『${VALUE_CREATION_PROCESS}』の具体的な工夫に『${CRAFT_ANSWER}』を入力する`,
            "事業部門で、『次へ →』を押す",
          ],
          Then: "診断の入力画面の間接部門が表示される",
        },
        {
          When: [
            `間接部門で、間接業務『${INDIRECT_TASK}』を選ぶ`,
            `間接部門で、間接業務『${INDIRECT_TASK}』の困りごとに『ある』を選ぶ`,
            `間接部門で、間接業務『${INDIRECT_TASK}』の困りごとの内容に『紙で集計している』を入力する`,
            `間接部門で、間接業務『${INDIRECT_TASK}』の専任の担当者に1を入力する`,
            "間接部門で、『診断する』を押す",
          ],
          Then: THENS_BY_ENVIRONMENT,
        },
      ],
    },
    async ({ page, environment }) => {
      await page.goto("/");
      await page.getByRole("button", { name: "診断を始める" }).click();
      await expect(page.getByRole("heading", { name: "事業概要" })).toBeVisible();

      await page.getByRole("combobox", { name: "ビジネスの候補" }).selectOption({ label: BUSINESS_OPTION });
      await page.getByLabel("1つ目（必須）").fill(STRENGTH);
      await page.getByRole("checkbox", { name: VALUE_CREATION_PROCESS, exact: true }).check();
      await page.getByRole("button", { name: "次へ →" }).click();
      await expect(page.getByRole("heading", { name: "事業部門" })).toBeVisible();

      await page.getByRole("button", { name: `${VALUE_CREATION_PROCESS}、未回答` }).click();
      await page.getByLabel("具体的な工夫").fill(CRAFT_ANSWER);
      await page.getByRole("button", { name: "次へ →" }).click();
      await expect(page.getByRole("heading", { name: "間接部門" })).toBeVisible();

      await page.getByRole("checkbox", { name: INDIRECT_TASK, exact: true }).check();
      const section = page.getByRole("region", { name: `${INDIRECT_TASK}の回答` });
      await section.getByRole("radio", { name: "ある" }).check();
      await section.getByLabel("どのようなことに困っていますか？").fill("紙で集計している");
      await section.getByLabel("専任の担当者（人）").fill("1");
      await page.getByRole("button", { name: "診断する" }).click();

      await expect(RESULT_LOCATORS_BY_ENVIRONMENT[environment](page).first()).toBeVisible({
        timeout: RESULT_TIMEOUT_MS,
      });
    },
  );
}
