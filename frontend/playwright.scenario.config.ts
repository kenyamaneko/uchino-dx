import { defineConfig } from "@playwright/test";
import { SCENARIO_ENVIRONMENT_KEY } from "./scenario/scenarioCase";

// ワーカーも設定を読み直し、defineScenarioCase が環境変数から実行中の環境を読むため、ここで設定する。
process.env[SCENARIO_ENVIRONMENT_KEY] = "ローカル";

const TEST_TIMEOUT_MS = 60_000;
const EXPECT_TIMEOUT_MS = 15_000;

export default defineConfig({
  testDir: "scenario",
  testMatch: "**/*.spec.ts",
  globalSetup: "./scenario/globalSetup.ts",
  workers: 1,
  timeout: TEST_TIMEOUT_MS,
  expect: { timeout: EXPECT_TIMEOUT_MS },
  reporter: [["list"], ["junit", { outputFile: "test-results/junit-scenario.xml" }]],
  outputDir: "test-results/playwright-scenario",
  use: { locale: "ja-JP" },
});
