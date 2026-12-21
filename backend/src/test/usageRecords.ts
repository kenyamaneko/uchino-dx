import { runInDurableObject } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { API_PATHS } from "@uchino-dx/api-contract";
import { getApi } from "./workerApi";

const COUNTER_OBJECT_NAME = "ai-usage";

type StoredRow = Record<string, SqlStorageValue>;

/** 利用回数の記録を空のまま、接続元ごとの回数の書き込みを失敗させる。 */
export async function failClientCountWrites(): Promise<void> {
  // 回数の記録のテーブルは Durable Object を最初に呼んだときにできるため、トリガーを作る前に利用上限の確認 API を呼ぶ。
  await getApi(API_PATHS.dailyLimitStatus);
  await runInDurableObject(env.AI_USAGE_COUNTER.getByName(COUNTER_OBJECT_NAME), (_instance, state) => {
    state.storage.sql.exec(
      "CREATE TRIGGER fail_client BEFORE INSERT ON daily_usage WHEN NEW.scope LIKE 'client:%' BEGIN SELECT RAISE(ABORT, 'test'); END",
    );
  });
}

/** 利用回数を数える Durable Object が保存している内容の全体を読む。 */
export function readUsageCounterStorage() {
  return runInDurableObject(env.AI_USAGE_COUNTER.getByName(COUNTER_OBJECT_NAME), async (_instance, state) => {
    const tableNames = state.storage.sql
      .exec<{ name: string }>(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '\\_cf\\_%' ESCAPE '\\'",
      )
      .toArray()
      .map((table) => table.name);
    const tables: Record<string, StoredRow[]> = Object.fromEntries(
      tableNames.map((name) => [
        name,
        state.storage.sql.exec<StoredRow>(`SELECT * FROM "${name}" ORDER BY 1, 2`).toArray(),
      ]),
    );
    const keyValues = Object.fromEntries(await state.storage.list());
    return { tables, keyValues };
  });
}
