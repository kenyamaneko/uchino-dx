import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MASTER_TABLE_NAMES } from "./masterSeedFixtures";

const SOURCE_BACKEND_DIRECTORY = join(import.meta.dirname, "..", "..");
const COPIED_ENTRIES = ["scripts", "migrations", "package.json", "wrangler.jsonc", "tsconfig.json"];
const LOCAL_D1_ARGUMENTS = [
  "--local",
  "--env",
  "dev",
  "--config",
  "wrangler.jsonc",
  "--persist-to",
  "../.wrangler/local-state",
];
const COMMAND_TIMEOUT_MS = 60_000;

/** 投入先の 1 行。キーは列名。 */
export type DatabaseRow = Record<string, string | number | null>;

/** 投入コマンドの実行の結果。records は、出力のうち JSON の行。 */
export type CommandResult = {
  exitCode: number | null;
  output: string;
  records: Record<string, unknown>[];
};

/** 開発者のローカルのデータに触れずに投入コマンドを実行するための、一時フォルダに複製した backend と投入先のローカル D1。 */
export class MasterSeedSandbox {
  private readonly directory = mkdtempSync(join(tmpdir(), "uchino-dx-seed-"));
  private readonly backendDirectory = join(this.directory, "backend");
  private readonly masterSeedPath = join(this.directory, "testMaster.sql");
  private readonly environment = {
    ...process.env,
    CI: "true",
    WRANGLER_SEND_METRICS: "false",
    WRANGLER_LOG_PATH: join(this.directory, "logs"),
  };

  /** backend を一時フォルダに複製し、行の無い投入先を作る。 */
  prepare(): void {
    mkdirSync(this.backendDirectory);
    for (const entry of COPIED_ENTRIES) {
      cpSync(join(SOURCE_BACKEND_DIRECTORY, entry), join(this.backendDirectory, entry), { recursive: true });
    }
    symlinkSync(join(SOURCE_BACKEND_DIRECTORY, "node_modules"), join(this.backendDirectory, "node_modules"));
    this.runWrangler(["d1", "migrations", "apply", "DB", ...LOCAL_D1_ARGUMENTS]);
  }

  /** 診断マスターのファイルを書き換える。 */
  writeMasterSeed(sql: string): void {
    writeFileSync(this.masterSeedPath, sql);
  }

  /** 前提を作るため、指定の内容の診断マスターを投入する。投入に失敗したらエラーにする。 */
  applyMasterSeed(sql: string): void {
    this.writeMasterSeed(sql);
    execFileSync("npm", this.buildInsertMissingArguments(["--apply"]), this.buildExecOptions());
  }

  /** 投入コマンドを、ローカルの投入先に対して実行する。 */
  runInsertMissing(flags: readonly "--apply"[]): CommandResult {
    const result = spawnSync("npm", this.buildInsertMissingArguments(flags), this.buildExecOptions());
    if (result.error) throw result.error;
    const output = `${result.stdout}\n${result.stderr}`;
    const records = output
      .split("\n")
      .filter((line) => line.startsWith("{"))
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    return { exitCode: result.status, output, records };
  }

  /** 投入先に SQL を実行する。 */
  executeSql(sql: string): string {
    return this.runWrangler(["d1", "execute", "DB", ...LOCAL_D1_ARGUMENTS, "--json", "--command", sql]);
  }

  /** 投入先の診断マスターの、すべてのテーブルの行を読む。 */
  readRows(): Record<string, DatabaseRow[]> {
    const output = this.executeSql(MASTER_TABLE_NAMES.map((table) => `SELECT * FROM ${table}`).join("; "));
    const statements = JSON.parse(output) as { results: DatabaseRow[] }[];
    return Object.fromEntries(statements.map(({ results }, index) => [MASTER_TABLE_NAMES[index] as string, results]));
  }

  /** 一時フォルダを削除する。 */
  remove(): void {
    rmSync(this.directory, { recursive: true, force: true });
  }

  private buildInsertMissingArguments(flags: readonly "--apply"[]): string[] {
    return [
      "run",
      "seed:insert-missing",
      "--prefix",
      this.backendDirectory,
      "--",
      "--target",
      "local",
      "--master-seed-file",
      this.masterSeedPath,
      ...flags,
    ];
  }

  private buildExecOptions() {
    return {
      cwd: this.backendDirectory,
      env: this.environment,
      encoding: "utf8",
      timeout: COMMAND_TIMEOUT_MS,
    } as const;
  }

  private runWrangler(wranglerArguments: string[]): string {
    return execFileSync("npx", ["wrangler", ...wranglerArguments], { ...this.buildExecOptions(), stdio: "pipe" });
  }
}
