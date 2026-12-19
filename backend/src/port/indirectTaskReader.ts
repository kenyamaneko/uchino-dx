import type { IndirectTask } from "../domain/indirectTask";

/** 間接業務の診断マスターを読み取る。削除済みの行は返さない。 */
export interface IndirectTaskReader {
  listIndirectTasks(): Promise<IndirectTask[]>;
}
