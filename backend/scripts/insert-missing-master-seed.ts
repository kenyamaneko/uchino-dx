import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { parseArgs } from "node:util";
import { createMasterDatabase, loadMasterSeed, MASTER_SEED_FILE_OPTION } from "./masterSeed/database";
import {
  buildInsertSql,
  createMasterDatabaseWithRows,
  getTableRows,
  type MasterRowsByTable,
  planInsertion,
  readTableRows,
  readTableSchemas,
  type TablePlan,
  type TableSchema,
} from "./masterSeed/insertion";
import { validateMasterSeed } from "./masterSeed/validation";
import { executeSqlFile, readMasterRows, TARGET_NAMES, type TargetName } from "./masterSeed/wranglerD1";

type Options = { target: TargetName; isApply: boolean; seedFilePath: string | undefined };

function parseOptions(): Options {
  const { values } = parseArgs({
    options: {
      target: { type: "string" },
      apply: { type: "boolean", default: false },
      [MASTER_SEED_FILE_OPTION]: { type: "string" },
    },
    strict: true,
  });
  const target = TARGET_NAMES.find((name) => name === values.target);
  if (target === undefined) {
    throw new Error(`--target に ${TARGET_NAMES.join("・")} のどれかを指定する: ${values.target}`);
  }
  return { target, isApply: values.apply === true, seedFilePath: values[MASTER_SEED_FILE_OPTION] };
}

function validateRows(schemas: TableSchema[], rowsByTable: MasterRowsByTable): string[] {
  let database: DatabaseSync;
  try {
    database = createMasterDatabaseWithRows(schemas, rowsByTable);
  } catch (error) {
    throw new Error("制約に違反する行があり、診断マスターの状態を作れなかった", { cause: error });
  }
  return validateMasterSeed(database).failures;
}

function reportPlans(options: Options, plans: TablePlan[]): void {
  console.log(
    JSON.stringify({
      message: options.isApply
        ? "診断マスターの差分を確認しました"
        : "診断マスターの差分を確認しました。書き込んでいません",
      target: options.target,
      tables: plans.map((plan) => ({
        table: plan.table,
        toInsert: plan.rowsToInsert.length,
        unchanged: plan.unchangedCount,
        conflicting: plan.conflicts.length,
        onlyInDatabase: plan.onlyInDatabaseCount,
      })),
    }),
  );
  for (const plan of plans) {
    for (const conflict of plan.conflicts) {
      console.warn(
        JSON.stringify({
          message: "主キーが同じで中身が違う行があります。書き込みません",
          table: plan.table,
          primaryKey: conflict.primaryKey,
          differences: conflict.differences,
        }),
      );
    }
  }
}

function reportFailures(message: string, failures: string[]): void {
  for (const failure of failures) console.error(JSON.stringify({ message, failure }));
}

function insertRows(options: Options, schemas: TableSchema[], rowsToInsert: MasterRowsByTable): void {
  const directory = mkdtempSync(join(tmpdir(), "master-seed-"));
  try {
    const sqlFilePath = join(directory, "insert-missing.sql");
    writeFileSync(sqlFilePath, buildInsertSql(schemas, rowsToInsert));
    executeSqlFile(options.target, sqlFilePath);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

function insertMissingMasterSeed(): void {
  const options = parseOptions();
  const seedDatabase = createMasterDatabase();
  loadMasterSeed(seedDatabase, options.seedFilePath);
  const schemas = readTableSchemas(seedDatabase);
  const seedRows: MasterRowsByTable = Object.fromEntries(
    schemas.map((schema) => [schema.table, readTableRows(seedDatabase, schema.table)]),
  );
  const databaseRows = readMasterRows(options.target);

  const plans = schemas.map((schema) =>
    planInsertion(schema, getTableRows(seedRows, schema.table), getTableRows(databaseRows, schema.table)),
  );
  reportPlans(options, plans);
  const conflictCount = plans.reduce((total, plan) => total + plan.conflicts.length, 0);
  if (conflictCount > 0) {
    console.error(
      JSON.stringify({
        message: "主キーが同じで中身が違う行があるため、書き込まずに終了します",
        target: options.target,
        conflictCount,
      }),
    );
    process.exit(1);
  }

  const rowsToInsert: MasterRowsByTable = Object.fromEntries(plans.map((plan) => [plan.table, plan.rowsToInsert]));
  const rowsAfterInsert: MasterRowsByTable = Object.fromEntries(
    plans.map((plan) => [plan.table, [...getTableRows(databaseRows, plan.table), ...plan.rowsToInsert]]),
  );
  const failuresBeforeInsert = validateRows(schemas, rowsAfterInsert);
  if (failuresBeforeInsert.length > 0) {
    reportFailures("追加後の診断マスターがバリデーションに通りません。書き込んでいません", failuresBeforeInsert);
    process.exit(1);
  }
  console.log(JSON.stringify({ message: "追加後の診断マスターは、バリデーションに通ります" }));
  if (!options.isApply) return;

  const insertCount = plans.reduce((total, plan) => total + plan.rowsToInsert.length, 0);
  if (insertCount === 0) {
    console.log(JSON.stringify({ message: "追加する行がないため、書き込みません" }));
    return;
  }
  insertRows(options, schemas, rowsToInsert);
  const failuresAfterInsert = validateRows(schemas, readMasterRows(options.target));
  if (failuresAfterInsert.length > 0) {
    reportFailures("投入後の診断マスターがバリデーションに通りません。書き込み済みです", failuresAfterInsert);
    process.exit(1);
  }
  console.log(JSON.stringify({ message: "診断マスターの差分を投入しました", target: options.target, insertCount }));
}

try {
  insertMissingMasterSeed();
} catch (error) {
  console.error(
    JSON.stringify({
      message: "診断マスターの差分の投入に失敗しました",
      error: error instanceof Error ? error.message : String(error),
      cause: error instanceof Error && error.cause instanceof Error ? error.cause.message : undefined,
      stack: error instanceof Error ? error.stack : undefined,
    }),
  );
  process.exit(1);
}
