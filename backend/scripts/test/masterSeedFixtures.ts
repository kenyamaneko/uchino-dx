import { readFileSync } from "node:fs";

/** 診断マスターのテーブルの名前。 */
export const MASTER_TABLE_NAMES = [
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

/** テスト用の診断マスター A の INSERT 文。 */
export const MASTER_SEED_A = readFileSync(new URL("../../../test/testMasterA.sql", import.meta.url), "utf8");

/** 投入先だけに置く業種「建設業」の INSERT 文。 */
export const CONSTRUCTION_INDUSTRY_IN_DATABASE_SQL =
  "INSERT INTO industry (id, code, name, deleted_at) VALUES ('01900000-0000-7000-8000-000000000203', 'D', '建設業', NULL);\n";

/** ファイルに書く、投入先の行と ID が別の業種「建設業」の INSERT 文。 */
export const CONSTRUCTION_INDUSTRY_IN_FILE_SQL =
  "INSERT INTO industry (id, code, name, deleted_at) VALUES ('01900000-0000-7000-8000-000000000204', 'F', '建設業', NULL);\n";

/** 間接業務「経費精算」の INSERT 文を、導入しやすさの順位を指定して作る。 */
export function createExpenseTaskSql(adoptionEaseRank: number): string {
  return `INSERT INTO indirect_task (id, category, name, check_content, adoption_ease_rank, display_order, deleted_at) VALUES ('01900000-0000-7000-8000-000000000703', 'お金', '経費精算', '精算の方法', ${adoptionEaseRank}, 3, NULL);\n`;
}
