import type { DiagnosisInput } from "../domain/diagnosisInput";
import { BusinessNotFoundError } from "../domain/errors";
import type { DiagnosisInputReader } from "../port/diagnosisInputReader";

/** ビジネスの診断入力を取得する。ビジネスが見つからないときは BusinessNotFoundError になる。 */
export type GetDiagnosisInput = (businessId: string) => Promise<DiagnosisInput>;

/** ビジネスの診断入力を取得する操作を、読み取り元を使って組み立てる。 */
export function createGetDiagnosisInput(reader: DiagnosisInputReader): GetDiagnosisInput {
  return async (businessId) => {
    const diagnosisInput = await reader.findDiagnosisInput(businessId);
    if (diagnosisInput === undefined) throw new BusinessNotFoundError(businessId);
    return diagnosisInput;
  };
}
