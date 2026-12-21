import { defineConfig } from "vitest/config";

// コマンドのテストは、1 ケースの中でローカル D1 に wrangler を何度も起動するため、既定の 5 秒より長くする。
const COMMAND_TEST_TIMEOUT_MS = 120_000;

export default defineConfig({
  test: {
    include: ["scripts/**/*.test.ts"],
    testTimeout: COMMAND_TEST_TIMEOUT_MS,
    hookTimeout: COMMAND_TEST_TIMEOUT_MS,
    reporters: ["default", "junit"],
    outputFile: { junit: "test-results/junit-command.xml" },
  },
});
