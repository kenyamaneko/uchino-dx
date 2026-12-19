import { applyD1Migrations, reset } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { createDatabase, type Database } from "../adapter/database/database";

/** マイグレーションだけを適用した、空の診断マスターのデータベースを作る。 */
export async function createEmptyDiagnosisMasterDatabase(): Promise<Database> {
  await reset();
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
  return createDatabase(env.DB);
}
