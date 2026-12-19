import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

export const backendDirectory = join(import.meta.dirname, "..", "..");

// 外部キーの参照先を、参照元より先に入れるため、参照先のテーブルを先に並べる。
export const MASTER_TABLES = [
  "business_model",
  "industry",
  "business_form",
  "business",
  "stage",
  "process",
  "process_form",
  "indirect_task",
  "product",
  "business_product",
  "business_product_evidence_url",
  "indirect_product_category",
  "indirect_product",
] as const;

/** 診断マスターの 1 行。キーは列名。 */
export type MasterRow = Record<string, string | number | null>;

/** マイグレーションだけを適用した、外部キーの検査が有効なメモリ内のデータベースを作る。 */
export function createMasterDatabase(): DatabaseSync {
  const database = new DatabaseSync(":memory:");
  database.exec("PRAGMA foreign_keys = ON");
  const migrationDirectory = join(backendDirectory, "migrations");
  for (const file of readdirSync(migrationDirectory)
    .filter((name) => name.endsWith(".sql"))
    .sort()) {
    for (const statement of readFileSync(join(migrationDirectory, file), "utf8").split("--> statement-breakpoint")) {
      database.exec(statement);
    }
  }
  return database;
}

const NON_INSERT_PREVIEW_LENGTH = 60;
const INSERT_STATEMENT_PATTERN = /^INSERT\s+INTO\s/i;

function splitStatements(sqlText: string): string[] {
  const statements: string[] = [];
  let current = "";
  let isInString = false;
  let isInComment = false;
  for (let index = 0; index < sqlText.length; index++) {
    const character = sqlText.charAt(index);
    if (isInComment) {
      isInComment = character !== "\n";
    } else if (isInString) {
      current += character;
      isInString = character !== "'";
    } else if (character === "-" && sqlText.charAt(index + 1) === "-") {
      isInComment = true;
    } else if (character === ";") {
      statements.push(current.trim());
      current = "";
    } else {
      current += character;
      isInString = character === "'";
    }
  }
  statements.push(current.trim());
  return statements.filter((statement) => statement !== "");
}

/** SQL のうち、INSERT 文でない文の先頭を返す。 */
export function findNonInsertStatements(sqlText: string): string[] {
  return splitStatements(sqlText)
    .filter((statement) => !INSERT_STATEMENT_PATTERN.test(statement))
    .map((statement) => statement.slice(0, NON_INSERT_PREVIEW_LENGTH));
}

/** 診断マスターの INSERT 文を、データベースに実行する。INSERT 文でない文があるときはエラーにする。 */
export function loadMasterSeed(database: DatabaseSync): void {
  const sqlText = readFileSync(join(backendDirectory, "seed", "masters.sql"), "utf8");
  const nonInsertStatements = findNonInsertStatements(sqlText);
  if (nonInsertStatements.length > 0) {
    throw new Error(`診断マスターに INSERT 文でない文がある: ${nonInsertStatements.join(" | ")}`);
  }
  database.exec(sqlText);
}
