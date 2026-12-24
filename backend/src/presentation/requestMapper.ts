import type { DiagnoseRequest } from "@uchino-dx/api-contract";
import type { DiagnosisAnswers } from "../domain/diagnosisAnswers";

/** 診断送信のリクエストを、業務ロジック側の診断の送信内容に変換する。 */
export function toDiagnosisAnswers(request: DiagnoseRequest): DiagnosisAnswers {
  return {
    businessId: request.businessId,
    selectedFormIds: request.selectedFormIds,
    strengths: request.strengths,
    valueCreationProcesses: request.valueCreationProcesses,
    laborSavingProcesses: request.laborSavingProcesses,
    indirectTasks: request.indirectTasks,
  };
}
