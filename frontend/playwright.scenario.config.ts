import { defineConfig } from "@playwright/test";

const TEST_TIMEOUT_MS = 60_000;
const EXPECT_TIMEOUT_MS = 15_000;

export default defineConfig({
  testDir: "scenario",
  testMatch: "**/*.spec.ts",
  globalSetup: "./scenario/testMasterGlobalSetup.ts",
  workers: 1,
  timeout: TEST_TIMEOUT_MS,
  expect: { timeout: EXPECT_TIMEOUT_MS },
  reporter: [["list"], ["junit", { outputFile: "test-results/junit-scenario.xml" }]],
  outputDir: "test-results/playwright-scenario",
  use: { locale: "ja-JP" },
});
