import { env } from "cloudflare:workers";
import { createEmptyDiagnosisMasterDatabase } from "./database";

/** テスト用の診断マスター B の ID。 */
export const MASTER_B_IDS = {
  business: "01900000-0000-7000-8000-000000001401",
  shopForm: "01900000-0000-7000-8000-000000001301",
  process: {
    recipe: "01900000-0000-7000-8000-000000001601",
    materialOrder: "01900000-0000-7000-8000-000000001603",
    dailyReport: "01900000-0000-7000-8000-000000001604",
    stockCount: "01900000-0000-7000-8000-000000001605",
    onlineShipping: "01900000-0000-7000-8000-000000001606",
  },
  indirectTask: {
    invoicing: "01900000-0000-7000-8000-000000001701",
    attendance: "01900000-0000-7000-8000-000000001702",
  },
  product: {
    a: "01900000-0000-7000-8000-000000001801",
    b: "01900000-0000-7000-8000-000000001802",
    c: "01900000-0000-7000-8000-000000001803",
    d: "01900000-0000-7000-8000-000000001804",
    e: "01900000-0000-7000-8000-000000001805",
    f: "01900000-0000-7000-8000-000000001806",
  },
} as const;

const INSERT_STATEMENTS = [
  `INSERT INTO business_model (id, name, display_order, deleted_at) VALUES ('01900000-0000-7000-8000-000000001101', 'モノ生産型', 1, NULL)`,
  `INSERT INTO industry (id, code, name, deleted_at) VALUES ('01900000-0000-7000-8000-000000001201', 'E', '製造業', NULL)`,
  `INSERT INTO business_form (id, form_group, name, display_order, deleted_at) VALUES ('01900000-0000-7000-8000-000000001301', 'sales', '店舗', 1, NULL), ('01900000-0000-7000-8000-000000001302', 'sales', '独自EC', 2, NULL)`,
  `INSERT INTO business (id, name, business_model_id, industry_id, has_sales_form, has_contract_form, display_order, deleted_at) VALUES ('01900000-0000-7000-8000-000000001401', 'テスト診断ビジネス', '01900000-0000-7000-8000-000000001101', '01900000-0000-7000-8000-000000001201', 1, 0, 1, NULL), ('01900000-0000-7000-8000-000000001402', 'テスト別ビジネス', '01900000-0000-7000-8000-000000001101', '01900000-0000-7000-8000-000000001201', 0, 0, 2, NULL)`,
  `INSERT INTO stage (id, number, name, deleted_at) VALUES ('01900000-0000-7000-8000-000000001501', 1, '製造', NULL)`,
  `INSERT INTO process (id, business_id, stage_id, name, diagnosis_type, display_order, deleted_at) VALUES
 ('01900000-0000-7000-8000-000000001601', '01900000-0000-7000-8000-000000001401', '01900000-0000-7000-8000-000000001501', '製法を決める', 'value_creation', 1, NULL),
 ('01900000-0000-7000-8000-000000001602', '01900000-0000-7000-8000-000000001401', '01900000-0000-7000-8000-000000001501', '仕上げを確認する', 'value_creation', 2, NULL),
 ('01900000-0000-7000-8000-000000001603', '01900000-0000-7000-8000-000000001401', '01900000-0000-7000-8000-000000001501', '材料を発注する', 'labor_saving', 3, NULL),
 ('01900000-0000-7000-8000-000000001604', '01900000-0000-7000-8000-000000001401', '01900000-0000-7000-8000-000000001501', '日報を書く', 'labor_saving', 4, NULL),
 ('01900000-0000-7000-8000-000000001605', '01900000-0000-7000-8000-000000001401', '01900000-0000-7000-8000-000000001501', '在庫を数える', 'labor_saving', 5, NULL),
 ('01900000-0000-7000-8000-000000001606', '01900000-0000-7000-8000-000000001401', '01900000-0000-7000-8000-000000001501', '通販の出荷を手配する', 'labor_saving', 6, NULL)`,
  `INSERT INTO process_form (process_id, business_form_id, deleted_at) VALUES ('01900000-0000-7000-8000-000000001606', '01900000-0000-7000-8000-000000001302', NULL)`,
  `INSERT INTO indirect_task (id, category, name, check_content, adoption_ease_rank, display_order, deleted_at) VALUES ('01900000-0000-7000-8000-000000001701', 'お金', '請求書発行', '請求の方法', 2, 1, NULL), ('01900000-0000-7000-8000-000000001702', '人', '勤怠管理', '勤怠の方法', 1, 2, NULL), ('01900000-0000-7000-8000-000000001703', 'お金', '経費精算', '精算の方法', 3, 3, NULL)`,
  `INSERT INTO product (id, name, reference_url, deleted_at) VALUES ('01900000-0000-7000-8000-000000001801', '製品A', 'https://example.com/a', NULL), ('01900000-0000-7000-8000-000000001802', '製品B', 'https://example.com/b', NULL), ('01900000-0000-7000-8000-000000001803', '製品C', 'https://example.com/c', NULL), ('01900000-0000-7000-8000-000000001804', '製品D', 'https://example.com/d', NULL), ('01900000-0000-7000-8000-000000001805', '製品E', 'https://example.com/e', NULL), ('01900000-0000-7000-8000-000000001806', '製品F', 'https://example.com/f', NULL)`,
  `INSERT INTO business_product (business_id, product_id, capability_summary, deleted_at) VALUES ('01900000-0000-7000-8000-000000001401', '01900000-0000-7000-8000-000000001801', '機能A', NULL), ('01900000-0000-7000-8000-000000001401', '01900000-0000-7000-8000-000000001802', '機能B', NULL), ('01900000-0000-7000-8000-000000001401', '01900000-0000-7000-8000-000000001803', '機能C', NULL), ('01900000-0000-7000-8000-000000001401', '01900000-0000-7000-8000-000000001804', '機能D', NULL), ('01900000-0000-7000-8000-000000001402', '01900000-0000-7000-8000-000000001801', '機能A', NULL), ('01900000-0000-7000-8000-000000001402', '01900000-0000-7000-8000-000000001806', '機能F', NULL)`,
  `INSERT INTO business_product_evidence_url (business_id, product_id, sequence_number, url, deleted_at) VALUES ('01900000-0000-7000-8000-000000001401', '01900000-0000-7000-8000-000000001801', 1, 'https://example.com/evidence/a1', NULL), ('01900000-0000-7000-8000-000000001401', '01900000-0000-7000-8000-000000001801', 2, 'https://example.com/evidence/a2', NULL), ('01900000-0000-7000-8000-000000001401', '01900000-0000-7000-8000-000000001802', 1, 'https://example.com/evidence/b', NULL), ('01900000-0000-7000-8000-000000001401', '01900000-0000-7000-8000-000000001803', 1, 'https://example.com/evidence/c', NULL), ('01900000-0000-7000-8000-000000001401', '01900000-0000-7000-8000-000000001804', 1, 'https://example.com/evidence/d', NULL), ('01900000-0000-7000-8000-000000001402', '01900000-0000-7000-8000-000000001801', 1, 'https://example.com/evidence/a-other', NULL), ('01900000-0000-7000-8000-000000001402', '01900000-0000-7000-8000-000000001806', 1, 'https://example.com/evidence/f', NULL)`,
  `INSERT INTO indirect_product_category (id, name, deleted_at) VALUES ('01900000-0000-7000-8000-000000001901', '請求', NULL), ('01900000-0000-7000-8000-000000001902', '経理', NULL)`,
  `INSERT INTO indirect_product (product_id, indirect_product_category_id, capability_summary, evidence_url, deleted_at) VALUES ('01900000-0000-7000-8000-000000001805', '01900000-0000-7000-8000-000000001901', '請求の機能', 'https://example.com/evidence/e1', NULL), ('01900000-0000-7000-8000-000000001805', '01900000-0000-7000-8000-000000001902', '経理の機能', 'https://example.com/evidence/e2', NULL)`,
];

/** 空の D1 を作り直し、テスト用の診断マスター B を登録する。Durable Object の保存内容も空になる。 */
export async function prepareDiagnosisMasterB(): Promise<void> {
  await createEmptyDiagnosisMasterDatabase();
  await env.DB.batch(INSERT_STATEMENTS.map((statement) => env.DB.prepare(statement)));
}
