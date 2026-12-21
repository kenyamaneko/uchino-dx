import { spawnSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** テスト用の診断マスター A を入れた状態の保存先を渡す環境変数。 */
export const TEST_MASTER_STATE_KEY = "SCENARIO_TEST_MASTER_STATE";

const scenarioDirectory = path.dirname(fileURLToPath(import.meta.url));
const frontendDirectory = path.resolve(scenarioDirectory, "..");

/** バックエンドのフォルダ。 */
export const backendDirectory = path.resolve(frontendDirectory, "../backend");

/** バックエンドの wrangler の実行ファイル。 */
export const wranglerBinary = path.join(backendDirectory, "node_modules/.bin/wrangler");

/** wrangler を実行するときの環境変数。 */
export const wranglerEnvironment = { ...process.env, WRANGLER_HIDE_BANNER: "true" };

function runCommandSync(command: string, args: readonly string[], cwd: string): void {
  const result = spawnSync(command, args, { cwd, encoding: "utf8", env: wranglerEnvironment });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(" ")} が失敗した\n${result.stdout}\n${result.stderr}`);
  }
}

/** 画面をビルドし、テスト用の診断マスター A だけが入り、回数の記録が空のローカルの状態を作る。 */
export default async function prepareTestMasterState(): Promise<() => Promise<void>> {
  runCommandSync("npm", ["run", "build"], frontendDirectory);
  const directory = await mkdtemp(path.join(tmpdir(), "uchino-dx-test-master-"));
  const database = ["DB", "--local", "--env", "dev", "--persist-to", directory];
  const testMasterPath = path.resolve(frontendDirectory, "../test/testMasterA.sql");
  const removeTestMasterState = () => rm(directory, { recursive: true, force: true });
  try {
    runCommandSync(wranglerBinary, ["d1", "migrations", "apply", ...database], backendDirectory);
    runCommandSync(wranglerBinary, ["d1", "execute", ...database, "--file", testMasterPath], backendDirectory);
  } catch (error) {
    await removeTestMasterState();
    throw error;
  }
  process.env[TEST_MASTER_STATE_KEY] = directory;
  return removeTestMasterState;
}
