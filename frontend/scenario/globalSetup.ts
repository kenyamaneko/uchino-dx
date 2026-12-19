import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import type { Server } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { API_PATHS } from "@uchino-dx/api-contract";
import { findFreePort, LOCAL_HOST } from "../scripts/freePort";
import { prepareState } from "../scripts/preparedState";
import { createFakeClaudeServer } from "./fakeClaudeServer";

export const SCENARIO_URL_KEYS = {
  appUrl: "SCENARIO_APP_URL",
  fakeClaudeUrl: "SCENARIO_FAKE_CLAUDE_URL",
} as const;

const frontendDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const backendDirectory = path.resolve(frontendDirectory, "../backend");
const wranglerBinary = path.join(backendDirectory, "node_modules/.bin/wrangler");
const stateDirectory = path.join(frontendDirectory, "test-results/scenario-state");
const READY_TIMEOUT_MS = 90_000;
const READY_POLL_INTERVAL_MS = 500;
/** 上限の挙動は部品間結合テストで確かめているため、シナリオテストの繰り返しで当たらない値にする。 */
const UNLIMITED_OPERATIONS = "1000000";

function runSync(command: string, args: readonly string[], cwd: string): string {
  const result = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    env: { ...process.env, WRANGLER_HIDE_BANNER: "true" },
  });
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(" ")} が失敗した\n${result.stdout}\n${result.stderr}`);
  }
  return result.stdout;
}

function runWrangler(args: readonly string[]): string {
  return runSync(wranglerBinary, args, backendDirectory);
}

/**
 * 診断マスターを、ローカルのデータベースに入れる。マイグレーション・マスター・バックエンドの設定の内容が前回と同じときは、前回の状態をそのまま使う。
 * ローカルのデータベースの保存先は、設定の D1 の ID で決まるため、設定も作り直しの条件に含める。
 */
function prepareDatabase(): void {
  prepareState(
    stateDirectory,
    [
      path.join(backendDirectory, "migrations"),
      path.join(backendDirectory, "seed/masters.sql"),
      path.join(backendDirectory, "wrangler.jsonc"),
    ],
    () => {
      runWrangler(["d1", "migrations", "apply", "DB", "--local", "--env", "dev", "--persist-to", stateDirectory]);
      runWrangler([
        "d1",
        "execute",
        "DB",
        "--local",
        "--env",
        "dev",
        "--persist-to",
        stateDirectory,
        "--file",
        "seed/masters.sql",
      ]);
    },
  );
}

async function waitUntilReady(appUrl: string, worker: ChildProcess, output: () => string): Promise<void> {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (worker.exitCode !== null) throw new Error(`wrangler dev が終了した\n${output()}`);
    try {
      const response = await fetch(`${appUrl}${API_PATHS.businessChoices}`);
      if (response.ok) return;
    } catch {
      // 起動中は接続できないため、失敗を無視して待ち直す。
    }
    await new Promise((resolve) => setTimeout(resolve, READY_POLL_INTERVAL_MS));
  }
  throw new Error(`wrangler dev が ${READY_TIMEOUT_MS}ms 以内に起動しなかった\n${output()}`);
}

function stop(child: ChildProcess): Promise<void> {
  return new Promise((resolve) => {
    if (child.exitCode !== null) return resolve();
    child.once("exit", () => resolve());
    child.kill("SIGTERM");
  });
}

function closeServer(server: Server): Promise<void> {
  return new Promise((resolve) => server.close(() => resolve()));
}

/**
 * 実際のバックエンド（wrangler dev、ローカルの D1 と Durable Object）とビルドしたフロントエンドを、
 * 1 つの URL で動かす。AI だけは、ローカルのフェイクのサーバーに向ける。
 */
export default async function globalSetup(): Promise<() => Promise<void>> {
  runSync("npm", ["run", "build"], frontendDirectory);
  prepareDatabase();

  const fakeClaude = createFakeClaudeServer();
  const fakeClaudePort = await findFreePort();
  await new Promise<void>((resolve) => fakeClaude.server.listen(fakeClaudePort, LOCAL_HOST, resolve));
  const fakeClaudeUrl = `http://${LOCAL_HOST}:${fakeClaudePort}`;
  let worker: ChildProcess | undefined;
  let appUrl: string;
  try {
    const appPort = await findFreePort([fakeClaudePort]);
    const inspectorPort = await findFreePort([fakeClaudePort, appPort]);
    appUrl = `http://${LOCAL_HOST}:${appPort}`;

    let log = "";
    const startedWorker = spawn(
      wranglerBinary,
      [
        "dev",
        "--env",
        "dev",
        "--local",
        "--ip",
        LOCAL_HOST,
        "--port",
        String(appPort),
        "--inspector-port",
        String(inspectorPort),
        "--persist-to",
        stateDirectory,
        "--var",
        `AI_GATEWAY_BASE_URL:${fakeClaudeUrl}/anthropic`,
        "--var",
        "ANTHROPIC_API_KEY:scenario-anthropic-api-key",
        "--var",
        "AI_GATEWAY_TOKEN:scenario-ai-gateway-token",
        "--var",
        "IP_HASH_KEY:scenario-ip-hash-key",
        "--var",
        `DAILY_AI_OPERATION_LIMIT_TOTAL:${UNLIMITED_OPERATIONS}`,
        "--var",
        `DAILY_AI_OPERATION_LIMIT_PER_CLIENT:${UNLIMITED_OPERATIONS}`,
      ],
      { cwd: backendDirectory, env: { ...process.env, WRANGLER_HIDE_BANNER: "true" } },
    );
    worker = startedWorker;
    startedWorker.stdout?.on("data", (chunk) => {
      log += String(chunk);
    });
    startedWorker.stderr?.on("data", (chunk) => {
      log += String(chunk);
    });
    await waitUntilReady(appUrl, startedWorker, () => log);
  } catch (error) {
    if (worker !== undefined) await stop(worker);
    await closeServer(fakeClaude.server);
    throw error;
  }

  process.env[SCENARIO_URL_KEYS.appUrl] = appUrl;
  process.env[SCENARIO_URL_KEYS.fakeClaudeUrl] = fakeClaudeUrl;
  return async () => {
    if (worker !== undefined) await stop(worker);
    await closeServer(fakeClaude.server);
  };
}
