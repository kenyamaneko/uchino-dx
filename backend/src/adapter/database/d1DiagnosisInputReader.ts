import { and, asc, eq, exists, isNull, not, or, sql } from "drizzle-orm";
import type { DiagnosisInput, Process } from "../../domain/diagnosisInput";
import type { DiagnosisInputReader } from "../../port/diagnosisInputReader";
import type { Database } from "./database";
import { parseDiagnosisType } from "./rowParser";
import { business, businessForm, process, processForm, stage } from "./schema";

/** 診断マスターのD1から、ビジネスの診断入力を読み取る。 */
export class D1DiagnosisInputReader implements DiagnosisInputReader {
  constructor(private readonly db: Database) {}

  private hasProcessFormRow() {
    return exists(this.db.select({ one: sql`1` }).from(processForm).where(eq(processForm.processId, process.id)));
  }

  private hasActiveProcessFormRow() {
    return exists(
      this.db
        .select({ one: sql`1` })
        .from(processForm)
        .innerJoin(businessForm, eq(processForm.businessFormId, businessForm.id))
        .where(
          and(eq(processForm.processId, process.id), isNull(processForm.deletedAt), isNull(businessForm.deletedAt)),
        ),
    );
  }

  async findDiagnosisInput(businessId: string): Promise<DiagnosisInput | undefined> {
    const [businessRows, stages, processRows, processFormRows] = await this.db.batch([
      this.db
        .select({ id: business.id })
        .from(business)
        .where(and(eq(business.id, businessId), isNull(business.deletedAt))),
      this.db
        .select({ id: stage.id, number: stage.number, name: stage.name })
        .from(stage)
        .where(isNull(stage.deletedAt))
        .orderBy(asc(stage.number)),
      this.db
        .select({
          id: process.id,
          stageId: process.stageId,
          name: process.name,
          diagnosisType: process.diagnosisType,
        })
        .from(process)
        .innerJoin(stage, eq(process.stageId, stage.id))
        .where(
          and(
            eq(process.businessId, businessId),
            isNull(process.deletedAt),
            isNull(stage.deletedAt),
            or(not(this.hasProcessFormRow()), this.hasActiveProcessFormRow()),
          ),
        )
        .orderBy(asc(process.displayOrder)),
      this.db
        .select({ processId: processForm.processId, businessFormId: processForm.businessFormId })
        .from(processForm)
        .innerJoin(process, eq(processForm.processId, process.id))
        .innerJoin(businessForm, eq(processForm.businessFormId, businessForm.id))
        .where(
          and(
            eq(process.businessId, businessId),
            isNull(process.deletedAt),
            isNull(processForm.deletedAt),
            isNull(businessForm.deletedAt),
          ),
        )
        .orderBy(asc(businessForm.displayOrder), asc(businessForm.id)),
    ]);
    if (businessRows.length === 0) return undefined;

    const businessFormIdsByProcessId = new Map<string, string[]>();
    for (const row of processFormRows) {
      const businessFormIds = businessFormIdsByProcessId.get(row.processId) ?? [];
      businessFormIds.push(row.businessFormId);
      businessFormIdsByProcessId.set(row.processId, businessFormIds);
    }
    const processes: Process[] = processRows.map((row) => ({
      ...row,
      diagnosisType: parseDiagnosisType(row.diagnosisType),
      businessFormIds: businessFormIdsByProcessId.get(row.id) ?? [],
    }));
    return { stages, processes };
  }
}
