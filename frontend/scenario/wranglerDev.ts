import { type ChildProcess, spawn } from "node:child_process";
import { stripVTControlCharacters } from "node:util";
import { findFreePort, LOCAL_HOST } from "../scripts/freePort";
import { backendDirectory, wranglerBinary, wranglerEnvironment } from "./testMasterGlobalSetup";

// 起動の失敗の理由を wrangler の出力で示すため、Playwright のフィクスチャの待ち時間より先に打ち切る。
const START_TIMEOUT_MS = 60_000;

/** 起動した Worker の開発サーバー。 */
export type WranglerDevServer = { readonly url: string; readonly stop: () => Promise<void> };

function stopProcess(child: ChildProcess): Promise<void> {
  return new Promise((resolve) => {
    if (child.exitCode !== null || child.signalCode !== null) return resolve();
    child.once("exit", () => resolve());
    child.kill("SIGTERM");
  });
}

function waitForOutput(child: ChildProcess, expected: string): Promise<void> {
  return new Promise((resolve, reject) => {
    let output = "";
    const rejectStartup = (reason: string) => reject(new Error(`wrangler dev ${reason}\n${output}`));
    const timer = setTimeout(() => rejectStartup(`が ${START_TIMEOUT_MS}ms 以内に起動しなかった`), START_TIMEOUT_MS);
    const readStartupOutput = (chunk: Buffer) => {
      output += String(chunk);
      if (!stripVTControlCharacters(output).includes(expected)) return;
      clearTimeout(timer);
      resolve();
    };
    child.stdout?.on("data", readStartupOutput);
    child.stderr?.on("data", readStartupOutput);
    child.once("exit", () => {
      clearTimeout(timer);
      rejectStartup("が起動の前に終了した");
    });
  });
}

/**
 * Worker の開発サーバーをローカルで起動し、接続できるようになるまで待つ。
 * @param options stateDirectory は D1 と Durable Object の保存先。excludedPorts は使わないポート。extraArguments は `wrangler dev` に足す引数。
 */
export async function startWranglerDev(options: {
  stateDirectory: string;
  excludedPorts: readonly number[];
  extraArguments: readonly string[];
}): Promise<WranglerDevServer> {
  const port = await findFreePort(options.excludedPorts);
  const inspectorPort = await findFreePort([...options.excludedPorts, port]);
  const url = `http://${LOCAL_HOST}:${port}`;
  const child = spawn(
    wranglerBinary,
    [
      "dev",
      "--env",
      "dev",
      "--local",
      "--ip",
      LOCAL_HOST,
      "--port",
      String(port),
      "--inspector-port",
      String(inspectorPort),
      "--persist-to",
      options.stateDirectory,
      ...options.extraArguments,
    ],
    { cwd: backendDirectory, env: wranglerEnvironment },
  );
  try {
    await waitForOutput(child, `Ready on ${url}`);
  } catch (error) {
    await stopProcess(child);
    throw error;
  }
  return { url, stop: () => stopProcess(child) };
}
