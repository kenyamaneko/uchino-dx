import { asc, isNull } from "drizzle-orm";
import type { IndirectTask } from "../../domain/indirectTask";
import type { IndirectTaskReader } from "../../port/indirectTaskReader";
import type { Database } from "./database";
import { indirectTask } from "./schema";

/** 診断マスターのD1から、間接業務を読み取る。 */
export class D1IndirectTaskReader implements IndirectTaskReader {
  constructor(private readonly db: Database) {}

  listIndirectTasks(): Promise<IndirectTask[]> {
    return this.db
      .select({
        id: indirectTask.id,
        category: indirectTask.category,
        name: indirectTask.name,
        checkContent: indirectTask.checkContent,
        adoptionEaseRank: indirectTask.adoptionEaseRank,
      })
      .from(indirectTask)
      .where(isNull(indirectTask.deletedAt))
      .orderBy(asc(indirectTask.displayOrder));
  }
}
