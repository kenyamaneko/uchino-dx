import { type APIRequestContext, type Page, test } from "@playwright/test";

/** シナリオテストの実行で使える環境。カタログに載る順に並べる。 */
export const SCENARIO_ENVIRONMENTS = ["ローカル", "dev環境"] as const;

/** シナリオテストのケースが実行される環境の名前。 */
export type ScenarioEnvironment = (typeof SCENARIO_ENVIRONMENTS)[number];

export const SCENARIO_ENVIRONMENT_KEY = "SCENARIO_ENVIRONMENT";

/** 環境ごとに結果が違うステップの Then。環境名をキーにする。 */
export type EnvironmentThens = { readonly [Environment in ScenarioEnvironment]: string };

/** シナリオテストのケースの 1 ステップ。Given は前提が無いときや、直前のステップの結果の状態が前提のときに省略する。Then は、環境によって結果が違うときだけ環境名をキーにしたオブジェクトで書く。 */
export type ScenarioStep = {
  Given?: string;
  When: readonly [string, ...string[]];
  Then: string | EnvironmentThens;
};

/** シナリオテストのケースの項目。ステップは 1 つ以上で、環境は 1 つ以上。 */
export type ScenarioFields = {
  環境: readonly [ScenarioEnvironment, ...ScenarioEnvironment[]];
  正常異常: "正常系" | "異常系";
  観点?: readonly ("外部依存の失敗" | "回復確認" | "件数・有無")[];
  steps: readonly [ScenarioStep, ...ScenarioStep[]];
};

/** シナリオテストのケースの検証の本体に渡すもの。環境は、実行中の環境。 */
export type ScenarioBodyArguments = {
  page: Page;
  request: APIRequestContext;
  environment: ScenarioEnvironment;
};

function readCurrentEnvironment(): ScenarioEnvironment {
  const value = process.env[SCENARIO_ENVIRONMENT_KEY];
  if (value === "ローカル" || value === "dev環境") return value;
  throw new Error(`環境変数 ${SCENARIO_ENVIRONMENT_KEY} が、ローカルか dev環境 ではない。Playwright の設定が設定する`);
}

function validateEnvironmentThens(fields: ScenarioFields): void {
  if (new Set(fields.環境).size !== fields.環境.length) throw new Error("環境が重複している");
  for (const step of fields.steps) {
    const then = step.Then;
    if (typeof then === "string") continue;
    const isEveryEnvironmentListed = SCENARIO_ENVIRONMENTS.every((environment) => fields.環境.includes(environment));
    if (!isEveryEnvironmentListed) {
      throw new Error("環境ごとの Then は、ケースの環境がすべての環境のときだけ書ける");
    }
    const thens = SCENARIO_ENVIRONMENTS.map((environment) => then[environment]);
    if (new Set(thens).size === 1) throw new Error("環境ごとの Then が同じ内容のため、Then を 1 つにする");
  }
}

function composeThen(then: ScenarioStep["Then"]): string {
  if (typeof then === "string") return then;
  return SCENARIO_ENVIRONMENTS.map((environment) => `${environment}では${then[environment]}`).join("、");
}

function composeStepName(step: ScenarioStep): string {
  const operations = step.When.map((operation, index) =>
    index === step.When.length - 1 ? `${operation}と` : operation,
  );
  return [step.Given, ...operations, composeThen(step.Then)].filter(Boolean).join("、");
}

/**
 * シナリオテストのケースを 1 件登録する。名前はステップから組み立て、項目を注釈として結果に載せる。
 * ケースの環境に実行中の環境が含まれないときは、ケースがないものとして扱い、登録しない (スキップにしない)。
 */
export function defineScenarioCase(fields: ScenarioFields, body: (args: ScenarioBodyArguments) => Promise<void>): void {
  validateEnvironmentThens(fields);
  const environment = readCurrentEnvironment();
  if (!fields.環境.includes(environment)) return;
  test(fields.steps.map(composeStepName).join("→"), async ({ page, request }) => {
    const testInfo = test.info();
    testInfo.annotations.push({ type: "種別", description: "シナリオテスト" });
    testInfo.annotations.push({ type: "正常異常", description: fields.正常異常 });
    for (const viewpoint of fields.観点 ?? []) testInfo.annotations.push({ type: "観点", description: viewpoint });
    for (const caseEnvironment of fields.環境)
      testInfo.annotations.push({ type: "環境", description: caseEnvironment });
    for (const step of fields.steps) {
      if (step.Given) testInfo.annotations.push({ type: "Given", description: step.Given });
      for (const operation of step.When) testInfo.annotations.push({ type: "When", description: operation });
      if (typeof step.Then === "string") {
        testInfo.annotations.push({ type: "Then", description: step.Then });
        continue;
      }
      for (const thenEnvironment of SCENARIO_ENVIRONMENTS) {
        testInfo.annotations.push({ type: `Then:${thenEnvironment}`, description: step.Then[thenEnvironment] });
      }
    }
    await body({ page, request, environment });
  });
}
