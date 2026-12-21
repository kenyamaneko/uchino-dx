import path from "node:path";
import { fileURLToPath } from "node:url";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { configDefaults, defineConfig } from "vitest/config";

const backendDirectory = path.dirname(fileURLToPath(import.meta.url));
const migrations = await readD1Migrations(path.join(backendDirectory, "migrations"));

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./wrangler.jsonc", environment: "dev" },
      miniflare: {
        bindings: {
          TEST_MIGRATIONS: migrations,
          ANTHROPIC_API_KEY: "test-anthropic-api-key",
          AI_GATEWAY_BASE_URL: "https://ai-gateway.test/anthropic",
          AI_GATEWAY_TOKEN: "test-ai-gateway-token",
          IP_HASH_KEY: "test-ip-hash-key",
        },
      },
    }),
  ],
  test: {
    exclude: [...configDefaults.exclude, "scripts/**"],
    reporters: ["default", "junit"],
    outputFile: { junit: "test-results/junit.xml" },
  },
});
