export const API_PATH_PREFIX = "/api";

export const API_PATHS = {
  businessChoices: `${API_PATH_PREFIX}/business-choices`,
  diagnosisInput: `${API_PATH_PREFIX}/businesses/:businessId/diagnosis-input`,
  indirectTasks: `${API_PATH_PREFIX}/indirect-tasks`,
  questions: `${API_PATH_PREFIX}/questions`,
  diagnoses: `${API_PATH_PREFIX}/diagnoses`,
  processLinks: `${API_PATH_PREFIX}/process-links`,
  dailyLimitStatus: `${API_PATH_PREFIX}/daily-limit-status`,
} as const;

export const API_PATH_PATTERN = `${API_PATH_PREFIX}/*`;

/** 診断入力 API のパスを、ビジネスIDを埋めて作る。 */
export function buildDiagnosisInputPath(businessId: string): string {
  return API_PATHS.diagnosisInput.replace(":businessId", encodeURIComponent(businessId));
}
