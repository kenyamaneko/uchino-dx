import { type DrizzleD1Database, drizzle } from "drizzle-orm/d1";

/** 診断マスターを読み取るデータベース。 */
export type Database = DrizzleD1Database;

/** D1 のバインドから診断マスターのデータベースを作る。 */
export function createDatabase(d1: D1Database): Database {
  return drizzle(d1);
}
