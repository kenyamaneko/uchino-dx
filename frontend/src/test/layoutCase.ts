import { type Page, test } from "@playwright/test";
import type { Viewpoint } from "./defineCase";

/** Playwright で実行するレイアウトの確認の種別。 */
export type LayoutCaseKind = "部品間結合テスト";

/** レイアウトの確認のケースの 1 ステップ。 */
export type LayoutSpecStep = {
  Given?: string;
  When: readonly [string, ...string[]];
  Then: string;
};

/** レイアウトの確認のケースの項目。 */
export type LayoutSpecFields = {
  種別: LayoutCaseKind;
  正常異常: "正常系" | "異常系";
  観点?: readonly Viewpoint[];
  steps: readonly [LayoutSpecStep, ...LayoutSpecStep[]];
};

function composeStepName(step: LayoutSpecStep): string {
  const operations = step.When.map((operation, index) =>
    index === step.When.length - 1 ? `${operation}と` : operation,
  );
  return [step.Given, ...operations, step.Then].filter(Boolean).join("、");
}

/** ケースを 1 件登録する。テスト名はステップから組み立て、項目を注釈として結果に載せる。 */
export function defineLayoutCase(fields: LayoutSpecFields, body: (args: { page: Page }) => Promise<void>): void {
  const title = fields.steps.map(composeStepName).join("→");
  test(title, async ({ page }) => {
    const { annotations } = test.info();
    annotations.push({ type: "種別", description: fields.種別 });
    annotations.push({ type: "正常異常", description: fields.正常異常 });
    for (const viewpoint of fields.観点 ?? []) annotations.push({ type: "観点", description: viewpoint });
    for (const step of fields.steps) {
      if (step.Given) annotations.push({ type: "Given", description: step.Given });
      for (const operation of step.When) annotations.push({ type: "When", description: operation });
      annotations.push({ type: "Then", description: step.Then });
    }
    await body({ page });
  });
}
