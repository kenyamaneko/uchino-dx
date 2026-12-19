import { defineConfig } from "@playwright/test";
import { SCENARIO_ENVIRONMENT_KEY } from "./scenario/scenarioCase";
import { readDevBaseUrl } from "./scenario-dev/devBaseUrl";

// ワーカーも設定を読み直し、defineScenarioCase が環境変数から実行中の環境を読むため、ここで設定する。
process.env[SCENARIO_ENVIRONMENT_KEY] = "dev環境";

// 実環境の AI を呼ぶため、URL が無いまま起動しないよう、設定の読み込み時に検証する。
const baseURL = readDevBaseUrl();

/** 結果が出るまでに Sonnet の呼び出しが2回続くため、長めに待つ。 */
const TEST_TIMEOUT_MS = 300_000;
const EXPECT_TIMEOUT_MS = 30_000;

export default defineConfig({
  testDir: "scenario-dev",
  testMatch: "**/*.spec.ts",
  // 再実行は、AI の呼び出しと1日の回数の上限を余分に使うため、しない。
  retries: 0,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  timeout: TEST_TIMEOUT_MS,
  expect: { timeout: EXPECT_TIMEOUT_MS },
  reporter: [["list"], ["junit", { outputFile: "test-results/junit-scenario-dev.xml" }]],
  // Playwright は実行の開始時に出力先を消すため、ローカルのシナリオテストと別の場所にする。
  outputDir: "test-results/playwright-scenario-dev",
  use: { baseURL, locale: "ja-JP", trace: "retain-on-failure" },
});
