import { sql } from "drizzle-orm";
import { check, foreignKey, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

const createDeletedAtColumn = () => text("deleted_at");
const isNotDeleted = sql`deleted_at IS NULL`;

/** ビジネスモデルのテーブル。 */
export const businessModel = sqliteTable(
  "business_model",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    displayOrder: integer("display_order").notNull(),
    deletedAt: createDeletedAtColumn(),
  },
  (t) => [uniqueIndex("business_model_name_unique").on(t.name).where(isNotDeleted)],
);

/** 業種のテーブル。 */
export const industry = sqliteTable(
  "industry",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    deletedAt: createDeletedAtColumn(),
  },
  (t) => [
    uniqueIndex("industry_code_unique").on(t.code).where(isNotDeleted),
    uniqueIndex("industry_name_unique").on(t.name).where(isNotDeleted),
  ],
);

/** 形態のテーブル。 */
export const businessForm = sqliteTable(
  "business_form",
  {
    id: text("id").primaryKey(),
    formGroup: text("form_group").notNull(),
    name: text("name").notNull(),
    displayOrder: integer("display_order").notNull(),
    deletedAt: createDeletedAtColumn(),
  },
  (t) => [
    uniqueIndex("business_form_group_name_unique").on(t.formGroup, t.name).where(isNotDeleted),
    check("business_form_group_check", sql`${t.formGroup} IN ('sales', 'contract')`),
  ],
);

/** ビジネスのテーブル。 */
export const business = sqliteTable(
  "business",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    businessModelId: text("business_model_id")
      .notNull()
      .references(() => businessModel.id),
    industryId: text("industry_id")
      .notNull()
      .references(() => industry.id),
    hasSalesForm: integer("has_sales_form").notNull().default(0),
    hasContractForm: integer("has_contract_form").notNull().default(0),
    displayOrder: integer("display_order").notNull(),
    deletedAt: createDeletedAtColumn(),
  },
  (t) => [
    uniqueIndex("business_name_unique").on(t.name).where(isNotDeleted),
    check("business_has_sales_form_check", sql`${t.hasSalesForm} IN (0, 1)`),
    check("business_has_contract_form_check", sql`${t.hasContractForm} IN (0, 1)`),
  ],
);

/** 工程のテーブル。 */
export const stage = sqliteTable(
  "stage",
  {
    id: text("id").primaryKey(),
    number: integer("number").notNull(),
    name: text("name").notNull(),
    deletedAt: createDeletedAtColumn(),
  },
  (t) => [
    uniqueIndex("stage_number_unique").on(t.number).where(isNotDeleted),
    uniqueIndex("stage_name_unique").on(t.name).where(isNotDeleted),
    check("stage_number_check", sql`${t.number} >= 1`),
  ],
);

/** 固有プロセスのテーブル。 */
export const process = sqliteTable(
  "process",
  {
    id: text("id").primaryKey(),
    businessId: text("business_id")
      .notNull()
      .references(() => business.id),
    stageId: text("stage_id")
      .notNull()
      .references(() => stage.id),
    name: text("name").notNull(),
    diagnosisType: text("diagnosis_type").notNull(),
    displayOrder: integer("display_order").notNull(),
    deletedAt: createDeletedAtColumn(),
  },
  (t) => [
    uniqueIndex("process_business_name_unique").on(t.businessId, t.name).where(isNotDeleted),
    uniqueIndex("process_business_display_order_unique").on(t.businessId, t.displayOrder).where(isNotDeleted),
    check("process_diagnosis_type_check", sql`${t.diagnosisType} IN ('value_creation', 'labor_saving')`),
  ],
);

/** 固有プロセスの適用形態のテーブル。 */
export const processForm = sqliteTable(
  "process_form",
  {
    processId: text("process_id")
      .notNull()
      .references(() => process.id),
    businessFormId: text("business_form_id")
      .notNull()
      .references(() => businessForm.id),
    deletedAt: createDeletedAtColumn(),
  },
  (t) => [primaryKey({ columns: [t.processId, t.businessFormId] })],
);

/** 間接業務のテーブル。 */
export const indirectTask = sqliteTable(
  "indirect_task",
  {
    id: text("id").primaryKey(),
    category: text("category").notNull(),
    name: text("name").notNull(),
    checkContent: text("check_content").notNull(),
    adoptionEaseRank: integer("adoption_ease_rank").notNull(),
    displayOrder: integer("display_order").notNull(),
    deletedAt: createDeletedAtColumn(),
  },
  (t) => [
    uniqueIndex("indirect_task_name_unique").on(t.name).where(isNotDeleted),
    uniqueIndex("indirect_task_adoption_ease_rank_unique").on(t.adoptionEaseRank).where(isNotDeleted),
    check("indirect_task_adoption_ease_rank_check", sql`${t.adoptionEaseRank} >= 1`),
  ],
);

/** 製品のテーブル。 */
export const product = sqliteTable(
  "product",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    referenceUrl: text("reference_url").notNull(),
    deletedAt: createDeletedAtColumn(),
  },
  (t) => [uniqueIndex("product_name_unique").on(t.name).where(isNotDeleted)],
);

/** ビジネス別製品のテーブル。 */
export const businessProduct = sqliteTable(
  "business_product",
  {
    businessId: text("business_id")
      .notNull()
      .references(() => business.id),
    productId: text("product_id")
      .notNull()
      .references(() => product.id),
    capabilitySummary: text("capability_summary").notNull(),
    deletedAt: createDeletedAtColumn(),
  },
  (t) => [primaryKey({ columns: [t.businessId, t.productId] })],
);

/** ビジネス別製品の根拠URLのテーブル。 */
export const businessProductEvidenceUrl = sqliteTable(
  "business_product_evidence_url",
  {
    businessId: text("business_id").notNull(),
    productId: text("product_id").notNull(),
    sequenceNumber: integer("sequence_number").notNull(),
    url: text("url").notNull(),
    deletedAt: createDeletedAtColumn(),
  },
  (t) => [
    primaryKey({ columns: [t.businessId, t.productId, t.sequenceNumber] }),
    foreignKey({
      columns: [t.businessId, t.productId],
      foreignColumns: [businessProduct.businessId, businessProduct.productId],
    }),
    check("business_product_evidence_url_sequence_number_check", sql`${t.sequenceNumber} >= 1`),
  ],
);

/** 間接部門向け製品の市場分類のテーブル。 */
export const indirectProductCategory = sqliteTable(
  "indirect_product_category",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    deletedAt: createDeletedAtColumn(),
  },
  (t) => [uniqueIndex("indirect_product_category_name_unique").on(t.name).where(isNotDeleted)],
);

/** 間接部門向け製品のテーブル。 */
export const indirectProduct = sqliteTable(
  "indirect_product",
  {
    productId: text("product_id")
      .notNull()
      .references(() => product.id),
    indirectProductCategoryId: text("indirect_product_category_id")
      .notNull()
      .references(() => indirectProductCategory.id),
    capabilitySummary: text("capability_summary").notNull(),
    evidenceUrl: text("evidence_url").notNull(),
    deletedAt: createDeletedAtColumn(),
  },
  (t) => [primaryKey({ columns: [t.productId, t.indirectProductCategoryId] })],
);
