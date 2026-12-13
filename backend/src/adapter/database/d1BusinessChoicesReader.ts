import { and, asc, eq, isNull } from "drizzle-orm";
import type { Business, BusinessForm, BusinessModel, Industry } from "../../domain/businessChoices";
import type { BusinessChoicesReader } from "../../port/businessChoicesReader";
import type { Database } from "./database";
import { parseFlag, parseFormGroup } from "./rowParser";
import { business, businessForm, businessModel, industry } from "./schema";

/** 診断マスターのD1から、ビジネスの選択肢を読み取る。 */
export class D1BusinessChoicesReader implements BusinessChoicesReader {
  constructor(private readonly db: Database) {}

  listIndustries(): Promise<Industry[]> {
    return this.db
      .select({ id: industry.id, code: industry.code, name: industry.name })
      .from(industry)
      .where(isNull(industry.deletedAt))
      .orderBy(asc(industry.code));
  }

  listBusinessModels(): Promise<BusinessModel[]> {
    return this.db
      .select({ id: businessModel.id, name: businessModel.name })
      .from(businessModel)
      .where(isNull(businessModel.deletedAt))
      .orderBy(asc(businessModel.displayOrder));
  }

  async listBusinessForms(): Promise<BusinessForm[]> {
    const rows = await this.db
      .select({
        id: businessForm.id,
        formGroup: businessForm.formGroup,
        name: businessForm.name,
      })
      .from(businessForm)
      .where(isNull(businessForm.deletedAt))
      .orderBy(asc(businessForm.formGroup), asc(businessForm.displayOrder));
    return rows.map((row) => ({ ...row, formGroup: parseFormGroup(row.formGroup) }));
  }

  async listBusinesses(): Promise<Business[]> {
    const rows = await this.db
      .select({
        id: business.id,
        name: business.name,
        industryId: business.industryId,
        businessModelId: business.businessModelId,
        hasSalesForm: business.hasSalesForm,
        hasContractForm: business.hasContractForm,
      })
      .from(business)
      .innerJoin(industry, eq(business.industryId, industry.id))
      .innerJoin(businessModel, eq(business.businessModelId, businessModel.id))
      .where(and(isNull(business.deletedAt), isNull(industry.deletedAt), isNull(businessModel.deletedAt)))
      .orderBy(asc(business.displayOrder));
    return rows.map((row) => ({
      ...row,
      hasSalesForm: parseFlag(row.hasSalesForm),
      hasContractForm: parseFlag(row.hasContractForm),
    }));
  }
}
