import type { Business, BusinessForm, BusinessModel } from "../domain/businessChoices";
import type { DiagnosisInput } from "../domain/diagnosisInput";
import { BusinessNotFoundError } from "../domain/errors";
import type { BusinessChoicesReader } from "../port/businessChoicesReader";
import type { DiagnosisInputReader } from "../port/diagnosisInputReader";

/** ビジネスと、その診断に必要な診断マスター。 */
export type BusinessContext = {
  readonly business: Business;
  readonly businessModel: BusinessModel;
  readonly businessForms: readonly BusinessForm[];
  readonly diagnosisInput: DiagnosisInput;
};

/** ビジネスと診断入力を読み取る。ビジネスが見つからないときは BusinessNotFoundError になる。 */
export async function findBusinessContext(
  businessChoicesReader: BusinessChoicesReader,
  diagnosisInputReader: DiagnosisInputReader,
  businessId: string,
): Promise<BusinessContext> {
  const [businesses, businessModels, businessForms, diagnosisInput] = await Promise.all([
    businessChoicesReader.listBusinesses(),
    businessChoicesReader.listBusinessModels(),
    businessChoicesReader.listBusinessForms(),
    diagnosisInputReader.findDiagnosisInput(businessId),
  ]);
  const business = businesses.find((candidate) => candidate.id === businessId);
  if (business === undefined || diagnosisInput === undefined) throw new BusinessNotFoundError(businessId);
  const businessModel = businessModels.find((candidate) => candidate.id === business.businessModelId);
  if (businessModel === undefined) {
    throw new Error(`ビジネスのビジネスモデルが見つからない: ${business.id} ${business.businessModelId}`);
  }
  return { business, businessModel, businessForms, diagnosisInput };
}
