import { applyD1Migrations, reset } from "cloudflare:test";
import { env } from "cloudflare:workers";

/** マイグレーションだけを適用した、空の診断マスターのデータベースを作る。 */
export async function createEmptyDiagnosisMasterDatabase(): Promise<void> {
  await reset();
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
}

/** D1 のすべてのテーブルの行を、テーブル名ごとに読む。D1 が内部で使うテーブルは含めない。 */
export async function readDatabaseTables(): Promise<Record<string, Record<string, unknown>[]>> {
  const { results: tables } = await env.DB.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite~_%' ESCAPE '~' AND name NOT LIKE '~_cf~_%' ESCAPE '~' ORDER BY name",
  ).all<{ name: string }>();
  const rowsByTable = await Promise.all(
    tables.map(async ({ name }) => {
      const { results } = await env.DB.prepare(`SELECT * FROM "${name}" ORDER BY 1, 2`).all<Record<string, unknown>>();
      return [name, results] as const;
    }),
  );
  return Object.fromEntries(rowsByTable);
}
