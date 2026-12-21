import { cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test as base } from "@playwright/test";
import { type ClaudeMockServer, startClaudeMockServer } from "./claudeMockServer";
import { TEST_MASTER_STATE_KEY } from "./testMasterGlobalSetup";
import { startWranglerDev, type WranglerDevServer } from "./wranglerDev";

const BACKEND_TIMEOUT_MS = 90_000;
const DEFAULT_DAILY_LIMIT = 1000;
// 接続元ごとの回数を数えるため、テストの間は接続元を一つの値にそろえる。
const CLIENT_ADDRESS = "203.0.113.10";

/** 利用上限の回数。 */
export type UsageLimits = { readonly total: number; readonly perClient: number };

type ScenarioFixtures = {
  usageLimits: UsageLimits;
  claude: ClaudeMockServer;
  appUrl: string;
};

function readTestMasterStateDirectory(): string {
  const directory = process.env[TEST_MASTER_STATE_KEY];
  if (directory === undefined) {
    throw new Error(`環境変数 ${TEST_MASTER_STATE_KEY} が無い。Playwright の設定の globalSetup が設定する`);
  }
  return directory;
}

/**
 * 実際のバックエンドとビルドした画面を、1 つの URL で動かす。AI だけは、モックに向ける。
 * @param stateDirectory D1 と Durable Object の保存先。
 */
async function startBackend(
  stateDirectory: string,
  limits: UsageLimits,
  claude: ClaudeMockServer,
): Promise<WranglerDevServer> {
  const variables = {
    AI_GATEWAY_BASE_URL: claude.url,
    ANTHROPIC_API_KEY: "scenario-anthropic-api-key",
    AI_GATEWAY_TOKEN: "scenario-ai-gateway-token",
    IP_HASH_KEY: "scenario-ip-hash-key",
    DAILY_AI_OPERATION_LIMIT_TOTAL: String(limits.total),
    DAILY_AI_OPERATION_LIMIT_PER_CLIENT: String(limits.perClient),
  };
  return startWranglerDev({
    stateDirectory,
    excludedPorts: [claude.port],
    extraArguments: Object.entries(variables).flatMap(([name, value]) => ["--var", `${name}:${value}`]),
  });
}

export const test = base.extend<ScenarioFixtures>({
  usageLimits: [{ total: DEFAULT_DAILY_LIMIT, perClient: DEFAULT_DAILY_LIMIT }, { option: true }],
  // biome-ignore lint/correctness/noEmptyPattern: Playwright は第1引数の分割代入で使うフィクスチャを決めるため、何も使わなくても書く。
  claude: async ({}, use) => {
    const claude = await startClaudeMockServer();
    await use(claude);
    await claude.close();
    if (claude.problems.length > 0) throw new Error(`Claude API のモックの失敗\n${claude.problems.join("\n")}`);
  },
  appUrl: [
    async ({ usageLimits, claude }, use) => {
      const stateDirectory = await mkdtemp(path.join(tmpdir(), "uchino-dx-scenario-"));
      try {
        await cp(readTestMasterStateDirectory(), stateDirectory, { recursive: true });
        const backend = await startBackend(stateDirectory, usageLimits, claude);
        await use(backend.url);
        await backend.stop();
      } finally {
        await rm(stateDirectory, { recursive: true, force: true });
      }
    },
    { timeout: BACKEND_TIMEOUT_MS },
  ],
  context: async ({ context }, use) => {
    await context.setExtraHTTPHeaders({ "cf-connecting-ip": CLIENT_ADDRESS });
    await use(context);
  },
});
