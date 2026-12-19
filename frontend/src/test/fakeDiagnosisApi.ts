import type { DiagnosisApi } from "../port/diagnosisApi";

/** 呼ばれたら失敗するメソッドだけを持つ API。テストが使うメソッドだけを差し替える。 */
export function createFakeDiagnosisApi(overrides: Partial<DiagnosisApi>): DiagnosisApi {
  const createUnexpectedCallHandler = (name: string) => async () => {
    throw new Error(`想定外の呼び出し: ${name}`);
  };
  return {
    getBusinessChoices: createUnexpectedCallHandler("getBusinessChoices"),
    getDiagnosisInput: createUnexpectedCallHandler("getDiagnosisInput"),
    getIndirectTasks: createUnexpectedCallHandler("getIndirectTasks"),
    generateQuestions: createUnexpectedCallHandler("generateQuestions"),
    diagnose: createUnexpectedCallHandler("diagnose"),
    readProcessLinks: createUnexpectedCallHandler("readProcessLinks"),
    getDailyLimitStatus: createUnexpectedCallHandler("getDailyLimitStatus"),
    ...overrides,
  };
}
