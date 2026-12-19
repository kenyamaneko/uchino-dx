import type { IndirectTask } from "../domain/indirectTask";
import type { IndirectTaskReader } from "../port/indirectTaskReader";

/** 間接業務の一覧を取得する。 */
export type ListIndirectTasks = () => Promise<IndirectTask[]>;

/** 間接業務の一覧を取得する操作を、読み取り元を使って組み立てる。 */
export function createListIndirectTasks(reader: IndirectTaskReader): ListIndirectTasks {
  return () => reader.listIndirectTasks();
}
