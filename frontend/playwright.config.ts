import { defineConfig } from "@playwright/test";
import { findFreePort, LOCAL_HOST } from "./scripts/freePort";

// ワーカーも設定を読み直すため、最初に決めたポートを環境変数で引き継ぐ。
const PORT_ENV = "LAYOUT_TEST_PORT";
process.env[PORT_ENV] ??= String(await findFreePort());
const port = Number(process.env[PORT_ENV]);

export default defineConfig({
  testDir: "src",
  testMatch: "**/*.spec.ts",
  reporter: [["list"], ["junit", { outputFile: "test-results/junit-layout.xml" }]],
  outputDir: "test-results/playwright",
  use: { baseURL: `http://${LOCAL_HOST}:${port}`, locale: "ja-JP" },
  webServer: {
    command: `npx vite --host ${LOCAL_HOST} --strictPort`,
    url: `http://${LOCAL_HOST}:${port}`,
    env: { FRONTEND_DEV_PORT: String(port) },
    reuseExistingServer: false,
  },
});
