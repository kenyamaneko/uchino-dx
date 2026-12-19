import type { DailyLimitStatusResponse, DiagnoseResponse, Proposal as ProposalResponse } from "@uchino-dx/api-contract";
import type { DiagnosisResult, LaborSavingResult } from "../domain/diagnosisResult";
import type { Proposal } from "../domain/investmentProposal";
import type { DailyLimitStatus } from "../usecase/getDailyLimitStatus";
import { ERROR_MESSAGES, toDailyLimitReachedCode } from "./errorResponse";

function toLaborSavingFields(result: LaborSavingResult) {
  return {
    fullTimeEquivalent: result.fullTimeEquivalent ?? null,
    notIntroducedFullTimeEquivalent: result.notIntroducedFullTimeEquivalent ?? null,
    systemization: result.systemization,
    isProposalTarget: result.isProposalTarget,
  };
}

function toProposalResponse(proposal: Proposal): ProposalResponse {
  const target =
    proposal.target.type === "process"
      ? ({ type: "process", processId: proposal.target.id, name: proposal.target.name } as const)
      : ({ type: "indirect_task", indirectTaskId: proposal.target.id, name: proposal.target.name } as const);
  return {
    kind: proposal.kind,
    target,
    summary: proposal.summary,
    whatToDo: proposal.whatToDo,
    reason: proposal.reason,
    benefit: proposal.benefit,
    implementationMethod: proposal.implementationMethod,
    problemSummary: proposal.problemSummary ?? null,
    candidateProducts: proposal.candidateProducts,
    productConfirmation: proposal.productConfirmation,
  };
}

/** 診断の結果を、診断送信の応答に変換する。 */
export function toDiagnoseResponse(result: DiagnosisResult): DiagnoseResponse {
  return {
    valueCreationResults: result.valueCreationResults,
    laborSavingResults: result.laborSavingResults.map((laborSaving) => ({
      processId: laborSaving.processId,
      ...toLaborSavingFields(laborSaving),
    })),
    indirectTaskResults: result.indirectTaskResults.map((indirectTask) => ({
      indirectTaskId: indirectTask.indirectTaskId,
      ...toLaborSavingFields(indirectTask),
    })),
    proposals: result.proposals.map(toProposalResponse),
    noProposalReasons: result.noProposalReasons,
    utilizationIdeas: result.utilizationIdeas,
    hasExcludedCandidatesOrIdeas: result.hasExcludedCandidatesOrIdeas,
  };
}

/** 利用上限の確認の結果を、利用上限の確認 API の応答に変換する。 */
export function toDailyLimitStatusResponse(status: DailyLimitStatus): DailyLimitStatusResponse {
  if (!status.hasReachedDailyLimit) return { hasReachedDailyLimit: false };
  const code = toDailyLimitReachedCode(status.scope);
  return { hasReachedDailyLimit: true, code, message: ERROR_MESSAGES[code] };
}
