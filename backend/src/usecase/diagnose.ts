import { CORENESS_MIN, isAllUnknown, type ProcessCoreness, verifyCorenessScores } from "../domain/coreness";
import type { DiagnosisAnswers, Systemization, ValueCreationProcessAnswer } from "../domain/diagnosisAnswers";
import type { Process } from "../domain/diagnosisInput";
import type {
  DiagnosisResult,
  IndirectTaskResult,
  LaborSavingProcessResult,
  SystemizationResult,
  ValueCreationProcessResult,
} from "../domain/diagnosisResult";
import { InvalidDiagnosisRequestError } from "../domain/errors";
import type { IndirectTask } from "../domain/indirectTask";
import { combineProposalDrafts, verifyIndirectTaskAnalyses } from "../domain/indirectTaskAnalysis";
import {
  assembleInvestmentProposals,
  type InvestmentProposalDraft,
  type InvestmentProposalRequest,
  type NonProposalTargetProcess,
} from "../domain/investmentProposal";
import { type IssueDegree, verifyIssueDegrees } from "../domain/issueDegree";
import {
  type AnsweredProcess,
  listCandidateProcesses,
  resolveAnsweredProcesses,
  verifySelectedForms,
} from "../domain/processSelection";
import { findNoProposalReasons, selectProposalTargets } from "../domain/proposalTargets";
import { calculateSystemizationScore } from "../domain/systemization";
import type { BusinessChoicesReader } from "../port/businessChoicesReader";
import type { BusinessProductReader } from "../port/businessProductReader";
import type { CorenessScorer } from "../port/corenessScorer";
import type { DiagnosisInputReader } from "../port/diagnosisInputReader";
import type { IndirectProductReader } from "../port/indirectProductReader";
import type { IndirectTaskAnalyzer } from "../port/indirectTaskAnalyzer";
import type { IndirectTaskReader } from "../port/indirectTaskReader";
import type { InvestmentProposer } from "../port/investmentProposer";
import type { IssueDegreeScorer, IssueScoringTarget } from "../port/issueDegreeScorer";
import { logWarn } from "../utils/logger";
import type { ConsumeAiOperation } from "./aiOperationLimiter";
import { findBusinessContext } from "./findBusinessContext";

/**
 * 診断を送信し、採点・提案の対象の選定・提案を行う。
 * 入力が診断マスターと合わないときは BusinessNotFoundError・InvalidDiagnosisRequestError、
 * 1日あたりの AI を呼ぶ操作の回数の上限に達したときは DailyLimitReachedError、AI の失敗は AiUnavailableError・AiOutputInvalidError になる。
 */
export type Diagnose = (answers: DiagnosisAnswers, clientAddress: string) => Promise<DiagnosisResult>;

type DiagnoseDependencies = {
  readonly businessChoicesReader: BusinessChoicesReader;
  readonly diagnosisInputReader: DiagnosisInputReader;
  readonly indirectTaskReader: IndirectTaskReader;
  readonly businessProductReader: BusinessProductReader;
  readonly indirectProductReader: IndirectProductReader;
  readonly corenessScorer: CorenessScorer;
  readonly issueDegreeScorer: IssueDegreeScorer;
  readonly indirectTaskAnalyzer: IndirectTaskAnalyzer;
  readonly investmentProposer: InvestmentProposer;
  readonly consumeAiOperation: ConsumeAiOperation;
};

function toSystemizationResult(systemization: Systemization): SystemizationResult {
  return {
    score: calculateSystemizationScore(systemization),
    systemPercent: systemization.systemPercent,
    usesDataAnalysis: systemization.usesDataAnalysis,
    usesDataLinkage: systemization.usesDataLinkage,
  };
}

function verifyAnswerStrengths(answers: DiagnosisAnswers): void {
  for (const process of answers.valueCreationProcesses) {
    for (const answer of process.answers) {
      if (!answers.strengths.includes(answer.strength)) {
        throw new InvalidDiagnosisRequestError(`回答の強みが、入力した強みにない: ${answer.strength}`);
      }
    }
  }
}

function resolveIndirectTasks(indirectTasks: readonly IndirectTask[], answers: DiagnosisAnswers["indirectTasks"]) {
  const seen = new Set<string>();
  const resolved = answers.map((answer) => {
    const indirectTask = indirectTasks.find((candidate) => candidate.id === answer.indirectTaskId);
    if (indirectTask === undefined) {
      throw new InvalidDiagnosisRequestError(`回答された間接業務が存在しない: ${answer.indirectTaskId}`);
    }
    if (seen.has(answer.indirectTaskId)) {
      throw new InvalidDiagnosisRequestError(`間接業務の回答が重複している: ${answer.indirectTaskId}`);
    }
    seen.add(answer.indirectTaskId);
    return { indirectTask, answer };
  });
  return resolved.sort(
    (left, right) => indirectTasks.indexOf(left.indirectTask) - indirectTasks.indexOf(right.indirectTask),
  );
}

/** 診断を送信する操作を、読み取り元・AI・AI を呼ぶ操作の回数の上限を使って組み立てる。 */
export function createDiagnose(dependencies: DiagnoseDependencies): Diagnose {
  /**
   * 価値創出の固有プロセスごとのコア度と順位を決める。
   * 順位は、AI がコア度の高い順に並べた順（0 から）。AI に渡さない固有プロセスは、AI が並べた固有プロセスの後にする。
   */
  async function scoreCoreness(
    strengths: readonly string[],
    valueCreationAnswers: readonly AnsweredProcess<ValueCreationProcessAnswer>[],
  ): Promise<Map<string, { readonly coreness: number; readonly corenessRank: number }>> {
    // AI の呼び出しを、採点が要る固有プロセスがあるときだけにするため、回答がすべて「工夫は特にない」の固有プロセスは、AI に渡さず 0 点にする。
    const scoringProcesses = valueCreationAnswers
      .filter(({ answer }) => !isAllUnknown(answer))
      .map(({ process, answer }) => ({ processId: process.id, processName: process.name, answers: answer.answers }));
    const aiScores: ProcessCoreness[] =
      scoringProcesses.length === 0
        ? []
        : verifyCorenessScores(
            scoringProcesses.map((process) => process.processId),
            await dependencies.corenessScorer.scoreCoreness({ strengths, processes: scoringProcesses }),
          );
    const scores = new Map(
      aiScores.map((score, index) => [score.processId, { coreness: score.coreness, corenessRank: index }]),
    );
    for (const { process, answer } of valueCreationAnswers) {
      if (isAllUnknown(answer)) scores.set(process.id, { coreness: CORENESS_MIN, corenessRank: aiScores.length });
    }
    return scores;
  }

  /**
   * 間接業務の問題の読み取りと製品の提案、続けて製品の適合・提案文・活用案の生成の順に、AI を呼ぶ。
   * 間接業務の対象が無いときは、1回目を呼ばない。
   */
  async function proposeInvestmentDraft(request: InvestmentProposalRequest): Promise<InvestmentProposalDraft> {
    const indirectTargets = request.targets.filter((target) => target.type === "indirect_task");
    const analyses =
      indirectTargets.length === 0
        ? []
        : verifyIndirectTaskAnalyses(
            indirectTargets,
            await dependencies.indirectTaskAnalyzer.analyzeIndirectTasks({
              businessName: request.businessName,
              businessModelName: request.businessModelName,
              targets: indirectTargets,
              indirectProducts: request.indirectProducts,
            }),
          );
    return combineProposalDrafts(analyses, await dependencies.investmentProposer.proposeInvestments(request, analyses));
  }

  return async (answers, clientAddress) => {
    const { business, businessModel, businessForms, diagnosisInput } = await findBusinessContext(
      dependencies.businessChoicesReader,
      dependencies.diagnosisInputReader,
      answers.businessId,
    );
    verifySelectedForms(business, businessForms, answers.selectedFormIds);
    verifyAnswerStrengths(answers);
    const getDiagnosisMasterOrder = (process: Process) => diagnosisInput.processes.indexOf(process);
    const candidateProcesses = listCandidateProcesses(diagnosisInput.processes, answers.selectedFormIds);
    const valueCreationAnswers = resolveAnsweredProcesses(
      candidateProcesses,
      "value_creation",
      answers.valueCreationProcesses,
    ).sort((left, right) => getDiagnosisMasterOrder(left.process) - getDiagnosisMasterOrder(right.process));
    const laborSavingAnswers = resolveAnsweredProcesses(
      candidateProcesses,
      "labor_saving",
      answers.laborSavingProcesses,
    ).sort((left, right) => getDiagnosisMasterOrder(left.process) - getDiagnosisMasterOrder(right.process));
    const indirectTaskAnswers = resolveIndirectTasks(
      await dependencies.indirectTaskReader.listIndirectTasks(),
      answers.indirectTasks,
    );

    await dependencies.consumeAiOperation(clientAddress);

    const issueTargets: IssueScoringTarget[] = [
      ...laborSavingAnswers.flatMap(({ process, answer }) =>
        answer.issue.hasIssue ? [{ id: process.id, name: process.name, detail: answer.issue.detail }] : [],
      ),
      ...indirectTaskAnswers.flatMap(({ indirectTask, answer }) =>
        answer.issue.hasIssue ? [{ id: indirectTask.id, name: indirectTask.name, detail: answer.issue.detail }] : [],
      ),
    ];
    const [scoresByProcessId, issueDegrees] = await Promise.all([
      scoreCoreness(answers.strengths, valueCreationAnswers),
      issueTargets.length === 0
        ? new Map<string, IssueDegree>()
        : dependencies.issueDegreeScorer.scoreIssueDegrees(issueTargets).then((scores) =>
            verifyIssueDegrees(
              issueTargets.map((target) => target.id),
              scores,
            ),
          ),
    ]);
    function readIssueDegree(id: string, hasIssue: boolean): IssueDegree {
      if (!hasIssue) return 0;
      const degree = issueDegrees.get(id);
      if (degree === undefined) throw new Error(`困り度合いが決まっていない業務がある: ${id}`);
      return degree;
    }
    const scoredValueCreation = valueCreationAnswers.map(({ process, answer }) => {
      const score = scoresByProcessId.get(process.id);
      if (score === undefined) throw new Error(`コア度が決まっていない固有プロセスがある: ${process.id}`);
      return { process, answer, ...score };
    });
    const evaluatedLaborSaving = laborSavingAnswers.map(({ process, answer }) => ({
      process,
      order: getDiagnosisMasterOrder(process),
      answer,
      issueDegree: readIssueDegree(process.id, answer.issue.hasIssue),
    }));
    const evaluatedIndirectTasks = indirectTaskAnswers.map(({ indirectTask, answer }) => ({
      indirectTask,
      answer,
      issueDegree: readIssueDegree(indirectTask.id, answer.issue.hasIssue),
    }));
    const targetInput = {
      valueCreation: scoredValueCreation,
      laborSaving: evaluatedLaborSaving,
      indirectTasks: evaluatedIndirectTasks,
    };
    const targets = selectProposalTargets(targetInput);
    const targetIds = new Set(targets.map((target) => target.id));

    const nonProposalTargetProcesses: NonProposalTargetProcess[] = candidateProcesses
      .filter((process) => !targetIds.has(process.id))
      .map((process) => ({ id: process.id, name: process.name }));
    const [businessProducts, indirectProducts] = await Promise.all([
      targets.some((target) => target.type === "process")
        ? dependencies.businessProductReader.listBusinessProducts(business.id)
        : [],
      targets.some((target) => target.type === "indirect_task")
        ? dependencies.indirectProductReader.listIndirectProducts()
        : [],
    ]);
    const proposalRequest = {
      businessName: business.name,
      businessModelName: businessModel.name,
      strengths: answers.strengths,
      targets,
      businessProducts,
      indirectProducts,
      nonProposalTargetProcesses,
    };
    const assembled =
      targets.length === 0
        ? { proposals: [], utilizationIdeas: [], discarded: [] }
        : assembleInvestmentProposals(proposalRequest, await proposeInvestmentDraft(proposalRequest));
    for (const discarded of assembled.discarded) {
      logWarn("AI が挙げた候補製品または活用案が条件を満たさないため、診断結果から除いた", {
        ...discarded,
        businessId: business.id,
      });
    }

    const valueCreationResults: ValueCreationProcessResult[] = scoredValueCreation.map(
      ({ process, answer, coreness }) => ({
        processId: process.id,
        coreness,
        systemization: toSystemizationResult(answer.systemization),
        isProposalTarget: targetIds.has(process.id),
      }),
    );
    const laborSavingResults: LaborSavingProcessResult[] = evaluatedLaborSaving.map(
      ({ process, answer, issueDegree }) => ({
        processId: process.id,
        workloadDegree: answer.workloadDegree,
        issueDegree,
        systemization: toSystemizationResult(answer.systemization),
        isProposalTarget: targetIds.has(process.id),
      }),
    );
    const indirectTaskResults: IndirectTaskResult[] = evaluatedIndirectTasks
      .map(({ indirectTask, answer, issueDegree }) => ({
        indirectTaskId: indirectTask.id,
        workloadDegree: answer.workloadDegree,
        issueDegree,
        systemization: toSystemizationResult(answer.systemization),
        isProposalTarget: targetIds.has(indirectTask.id),
      }))
      .sort((left, right) => right.workloadDegree - left.workloadDegree);

    return {
      valueCreationResults,
      laborSavingResults,
      indirectTaskResults,
      proposals: assembled.proposals,
      noProposalReasons: findNoProposalReasons(targetInput),
      utilizationIdeas: assembled.utilizationIdeas,
      hasExcludedCandidatesOrIdeas: assembled.discarded.length > 0,
    };
  };
}
