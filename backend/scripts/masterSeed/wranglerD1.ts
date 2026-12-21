import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { z } from "zod";
import { backendDirectory, MASTER_TABLES } from "./database";
import type { MasterRowsByTable } from "./insertion";

export const TARGET_NAMES = ["local", "dev", "prod"] as const;

/** 投入先の D1 の名前。local はローカルの D1、dev と prod はリモートの D1。 */
export type TargetName = (typeof TARGET_NAMES)[number];

const WRANGLER_CONFIG_PATH = join(backendDirectory, "wrangler.jsonc");
const LOCAL_STATE_DIRECTORY = join(backendDirectory, "..", ".wrangler", "local-state");
const DATABASE_BINDING = "DB";
const LOCAL_ENVIRONMENT = "dev";
const MAX_OUTPUT_BYTES = 512 * 1024 * 1024;

const STATEMENT_RESULTS_SCHEMA = z.array(
  z.object({ results: z.array(z.record(z.string(), z.union([z.string(), z.number(), z.null()]))) }),
);

function executeWrangler(target: TargetName, sqlArguments: string[]): string {
  const targetArguments =
    target === "local"
      ? ["--local", "--env", LOCAL_ENVIRONMENT, "--persist-to", LOCAL_STATE_DIRECTORY]
      : ["--remote", "--env", target];
  const result = spawnSync(
    "npx",
    [
      "wrangler",
      "d1",
      "execute",
      DATABASE_BINDING,
      "--config",
      WRANGLER_CONFIG_PATH,
      ...targetArguments,
      ...sqlArguments,
    ],
    { cwd: backendDirectory, encoding: "utf8", maxBuffer: MAX_OUTPUT_BYTES },
  );
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`wrangler が失敗した (終了コード ${result.status}): ${result.stderr}${result.stdout}`);
  }
  return result.stdout;
}

/** 投入先の D1 から、診断マスターのすべてのテーブルの行を読む。 */
export function readMasterRows(target: TargetName): MasterRowsByTable {
  const output = executeWrangler(target, [
    "--json",
    "--command",
    MASTER_TABLES.map((table) => `SELECT * FROM ${table}`).join(";\n"),
  ]);
  const parsedResults = STATEMENT_RESULTS_SCHEMA.safeParse(JSON.parse(output));
  if (!parsedResults.success) {
    throw new Error("wrangler の出力が、文ごとの結果の形式ではない", { cause: parsedResults.error });
  }
  const statementResults = parsedResults.data;
  if (statementResults.length !== MASTER_TABLES.length) {
    throw new Error(`wrangler の結果の件数が、テーブルの数 ${MASTER_TABLES.length} と違う: ${statementResults.length}`);
  }
  return Object.fromEntries(
    MASTER_TABLES.map((table, index) => {
      const statementResult = statementResults[index];
      if (statementResult === undefined) throw new Error(`テーブル ${table} の結果がない`);
      return [table, statementResult.results];
    }),
  );
}

/** SQL のファイルを、投入先の D1 に、一つのまとまりとして実行する。 */
export function executeSqlFile(target: TargetName, sqlFilePath: string): void {
  executeWrangler(target, ["--file", sqlFilePath]);
}
