import type { DiagnosisInput } from "../domain/diagnosisInput";

/** ビジネスの診断入力に必要な診断マスターを読み取る。削除済みの行は返さない。 */
export interface DiagnosisInputReader {
  /** ビジネスが見つからない、または削除されているときは undefined を返す。 */
  findDiagnosisInput(businessId: string): Promise<DiagnosisInput | undefined>;
}
