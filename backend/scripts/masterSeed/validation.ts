import type { DatabaseSync } from "node:sqlite";
import { MASTER_TABLES } from "./database";

const UUID_V7_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const ID_TABLES = [
  "business_model",
  "industry",
  "business_form",
  "business",
  "stage",
  "process",
  "indirect_task",
  "product",
  "indirect_product_category",
];

/** 診断マスターのバリデーションの結果。 */
export type MasterSeedValidation = {
  failures: string[];
  counts: Record<string, number>;
};

/** 診断マスターの入ったデータベースが、バリデーションの項目を満たすか確かめる。 */
export function validateMasterSeed(database: DatabaseSync): MasterSeedValidation {
  const failures: string[] = [];
  function checkItem(description: string, isSatisfied: boolean) {
    if (!isSatisfied) failures.push(description);
  }
  function countRows(sqlText: string): number {
    const row = database.prepare(sqlText).get() as { count: number } | undefined;
    if (row === undefined) throw new Error(`件数を取得できなかった: ${sqlText}`);
    return row.count;
  }

  const counts: Record<string, number> = {};
  for (const table of MASTER_TABLES) {
    const tableCount = countRows(`SELECT COUNT(*) AS count FROM ${table}`);
    counts[table] = tableCount;
    checkItem(`${table}に1件以上の行がある`, tableCount > 0);
  }

  checkItem("外部キーの違反がない", database.prepare("PRAGMA foreign_key_check").all().length === 0);

  for (const table of ID_TABLES) {
    const ids = (database.prepare(`SELECT id FROM ${table}`).all() as { id: string }[]).map((row) => row.id);
    checkItem(
      `${table}のIDがすべてUUIDv7で重複しない`,
      ids.every((id) => UUID_V7_PATTERN.test(id)) && new Set(ids).size === ids.length,
    );
  }

  checkItem(
    "固有プロセスの適用形態の区分が、ビジネスが選ぶ形態区分と一致する",
    countRows(`SELECT COUNT(*) AS count FROM process_form pf
    JOIN process p ON p.id = pf.process_id
    JOIN business b ON b.id = p.business_id
    JOIN business_form f ON f.id = pf.business_form_id
    WHERE NOT ((f.form_group = 'sales' AND b.has_sales_form = 1) OR (f.form_group = 'contract' AND b.has_contract_form = 1))`) ===
      0,
  );
  checkItem(
    "すべてのビジネスが価値創出と省力化の固有プロセスを1件以上持つ",
    countRows(`SELECT COUNT(*) AS count FROM business b WHERE
    NOT EXISTS (SELECT 1 FROM process p WHERE p.business_id = b.id AND p.diagnosis_type = 'value_creation')
    OR NOT EXISTS (SELECT 1 FROM process p WHERE p.business_id = b.id AND p.diagnosis_type = 'labor_saving')`) === 0,
  );
  const rankCount = countRows("SELECT COUNT(DISTINCT adoption_ease_rank) AS count FROM indirect_task");
  const maxRank = countRows("SELECT MAX(adoption_ease_rank) AS count FROM indirect_task");
  checkItem(
    "間接業務の導入しやすさの順位が整数である",
    countRows("SELECT COUNT(*) AS count FROM indirect_task WHERE typeof(adoption_ease_rank) <> 'integer'") === 0,
  );
  checkItem(
    "間接業務の導入しやすさの順位が1から件数まで欠けずに並ぶ",
    rankCount === counts.indirect_task && maxRank === counts.indirect_task,
  );
  checkItem(
    "ビジネス別製品の根拠URLが、すべてのビジネス別製品に1件以上ある",
    countRows(`SELECT COUNT(*) AS count FROM business_product bs WHERE NOT EXISTS
    (SELECT 1 FROM business_product_evidence_url e WHERE e.business_id = bs.business_id AND e.product_id = bs.product_id)`) ===
      0,
  );
  const indirectEvidenceUrls = (
    database.prepare("SELECT evidence_url FROM indirect_product").all() as { evidence_url: string }[]
  ).map((row) => row.evidence_url);
  checkItem(
    "間接部門向け製品の根拠URLが、空白を除いてすべて空でない",
    indirectEvidenceUrls.every((url) => url.trim() !== ""),
  );
  checkItem(
    "削除済みの行が1件もない",
    MASTER_TABLES.every(
      (table) => countRows(`SELECT COUNT(*) AS count FROM ${table} WHERE deleted_at IS NOT NULL`) === 0,
    ),
  );

  return { failures, counts };
}
