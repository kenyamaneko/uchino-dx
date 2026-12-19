import type { DiagnoseRequest, Workload as WorkloadRequest } from "@uchino-dx/api-contract";
import type { DiagnosisAnswers, Workload } from "../domain/diagnosisAnswers";

function toWorkload(workload: WorkloadRequest): Workload {
  return {
    dedicatedCount: workload.dedicatedCount ?? undefined,
    concurrentCount: workload.concurrentCount ?? undefined,
    concurrentTimeSharePercent: workload.concurrentTimeSharePercent ?? undefined,
  };
}

/** 診断送信のリクエストを、業務ロジック側の診断の送信内容に変換する。 */
export function toDiagnosisAnswers(request: DiagnoseRequest): DiagnosisAnswers {
  return {
    businessId: request.businessId,
    selectedFormIds: request.selectedFormIds,
    strengths: request.strengths,
    valueCreationProcesses: request.valueCreationProcesses,
    laborSavingProcesses: request.laborSavingProcesses.map((process) => ({
      ...process,
      workload: toWorkload(process.workload),
    })),
    indirectTasks: request.indirectTasks.map((task) => ({ ...task, workload: toWorkload(task.workload) })),
  };
}
