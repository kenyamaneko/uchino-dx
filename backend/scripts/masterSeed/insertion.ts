import type { DatabaseSync } from "node:sqlite";
import { createMasterDatabase, MASTER_TABLES, type MasterRow } from "./database";

/** 診断マスターの列の値。 */
export type MasterValue = MasterRow[string];

/** テーブルごとの行。キーはテーブル名。 */
export type MasterRowsByTable = Record<string, MasterRow[]>;

/** テーブルの列と主キー。 */
export type TableSchema = {
  table: string;
  columns: string[];
  primaryKeyColumns: string[];
};

/** 主キーが同じで中身が違う列の、診断マスターのファイル側の値とデータベース側の値。 */
export type ColumnDifference = {
  seed: MasterValue;
  database: MasterValue;
};

/** 主キーが同じで中身が違う行。 */
export type RowConflict = {
  primaryKey: MasterRow;
  differences: Record<string, ColumnDifference>;
};

/** テーブル 1 つの、診断マスターのファイルとデータベースの比較の結果。 */
export type TablePlan = {
  table: string;
  rowsToInsert: MasterRow[];
  unchangedCount: number;
  conflicts: RowConflict[];
  onlyInDatabaseCount: number;
};

const SQL_NULL = "NULL";

/** 診断マスターのテーブルの列と主キーを、マイグレーションを適用したデータベースから読む。 */
export function readTableSchemas(database: DatabaseSync): TableSchema[] {
  return MASTER_TABLES.map((table) => {
    const columns = database.prepare(`PRAGMA table_info(${table})`).all() as { name: string; pk: number }[];
    return {
      table,
      columns: columns.map((column) => column.name),
      primaryKeyColumns: columns
        .filter((column) => column.pk > 0)
        .sort((left, right) => left.pk - right.pk)
        .map((column) => column.name),
    };
  });
}

/** テーブルの全行を、挿入された順に読む。 */
export function readTableRows(database: DatabaseSync, table: string): MasterRow[] {
  return database.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all() as MasterRow[];
}

function readColumn(row: MasterRow, column: string): MasterValue {
  const value = row[column];
  if (value === undefined) throw new Error(`行に列 ${column} がない: ${JSON.stringify(row)}`);
  return value;
}

/** テーブルごとの行から、テーブルの行を取り出す。 */
export function getTableRows(rowsByTable: MasterRowsByTable, table: string): MasterRow[] {
  const rows = rowsByTable[table];
  if (rows === undefined) throw new Error(`テーブル ${table} の行がない`);
  return rows;
}

function pickPrimaryKey(schema: TableSchema, row: MasterRow): MasterRow {
  return Object.fromEntries(schema.primaryKeyColumns.map((column) => [column, readColumn(row, column)]));
}

function identifyRow(schema: TableSchema, row: MasterRow): string {
  return JSON.stringify(schema.primaryKeyColumns.map((column) => readColumn(row, column)));
}

function findDifferences(schema: TableSchema, seedRow: MasterRow, databaseRow: MasterRow) {
  const differences: Record<string, ColumnDifference> = {};
  for (const column of schema.columns) {
    const seedValue = readColumn(seedRow, column);
    const databaseValue = readColumn(databaseRow, column);
    if (seedValue !== databaseValue) differences[column] = { seed: seedValue, database: databaseValue };
  }
  return differences;
}

/** 診断マスターのファイルの行を主キーでデータベースの行と比べ、データベースにない行を選ぶ。 */
export function planInsertion(schema: TableSchema, seedRows: MasterRow[], databaseRows: MasterRow[]): TablePlan {
  const databaseRowsByIdentity = new Map(databaseRows.map((row) => [identifyRow(schema, row), row]));
  const seedIdentities = new Set<string>();
  const rowsToInsert: MasterRow[] = [];
  const conflicts: RowConflict[] = [];
  let unchangedCount = 0;
  for (const seedRow of seedRows) {
    const identity = identifyRow(schema, seedRow);
    seedIdentities.add(identity);
    const databaseRow = databaseRowsByIdentity.get(identity);
    if (databaseRow === undefined) {
      rowsToInsert.push(seedRow);
      continue;
    }
    const differences = findDifferences(schema, seedRow, databaseRow);
    if (Object.keys(differences).length === 0) {
      unchangedCount += 1;
    } else {
      conflicts.push({ primaryKey: pickPrimaryKey(schema, seedRow), differences });
    }
  }
  const onlyInDatabaseCount = databaseRows.filter((row) => !seedIdentities.has(identifyRow(schema, row))).length;
  return { table: schema.table, rowsToInsert, unchangedCount, conflicts, onlyInDatabaseCount };
}

function toSqlLiteral(value: MasterValue): string {
  if (value === null) return SQL_NULL;
  if (typeof value === "number") return String(value);
  if (typeof value === "string") return `'${value.replaceAll("'", "''")}'`;
  throw new Error(`SQL の値にできない型の値がある: ${typeof value}`);
}

/** 行ごとに 1 つの INSERT 文を作る。 */
export function buildInsertStatements(schema: TableSchema, rows: MasterRow[]): string[] {
  const columnList = schema.columns.join(", ");
  return rows.map(
    (row) =>
      `INSERT INTO ${schema.table} (${columnList}) VALUES (${schema.columns.map((column) => toSqlLiteral(readColumn(row, column))).join(", ")});`,
  );
}

/** テーブルごとの行を、外部キーの参照先を先にして INSERT する SQL にする。 */
export function buildInsertSql(schemas: TableSchema[], rowsByTable: MasterRowsByTable): string {
  return schemas.flatMap((schema) => buildInsertStatements(schema, getTableRows(rowsByTable, schema.table))).join("\n");
}

/** テーブルごとの行を入れた、メモリ内のデータベースを作る。制約に違反する行があるときは失敗する。 */
export function createMasterDatabaseWithRows(schemas: TableSchema[], rowsByTable: MasterRowsByTable): DatabaseSync {
  const database = createMasterDatabase();
  database.exec(buildInsertSql(schemas, rowsByTable));
  return database;
}
