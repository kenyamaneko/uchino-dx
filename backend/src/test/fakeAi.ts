import type { ProcessCoreness } from "../domain/coreness";
import { type AiUsageDecision, type DailyAiOperationLimits, judgeDailyLimit } from "../domain/dailyLimit";
import type { DailyLimitReachedError } from "../domain/errors";
import type { IndirectTaskAnalysisDraft, IndirectTaskAnalysisRequest } from "../domain/indirectTaskAnalysis";
import type { InvestmentProposalRequest, InvestmentProposalTextDraft } from "../domain/investmentProposal";
import type { ProcessLink } from "../domain/processLink";
import type { QuestionDraft } from "../domain/question";
import type { AiUsageCounter, AiUsageLimitChecker } from "../port/aiUsageCounter";
import type { Clock } from "../port/clock";
import type { CorenessScorer, CorenessScoringRequest } from "../port/corenessScorer";
import type { IndirectTaskAnalyzer } from "../port/indirectTaskAnalyzer";
import type { InvestmentProposer } from "../port/investmentProposer";
import type { ProcessLinkReader } from "../port/processLinkReader";
import type { QuestionGenerator } from "../port/questionGenerator";
import type { ConsumeAiOperation } from "../usecase/aiOperationLimiter";
import { createProposalText } from "./proposalFixtures";

/** 設定した出力を返す、AI の代わりの質問生成。failure を設定すると、その誤りを投げる。 */
export class FakeQuestionGenerator implements QuestionGenerator {
  drafts: QuestionDraft[] = [];
  failure: Error | undefined;

  async generateQuestions(): Promise<QuestionDraft[]> {
    if (this.failure !== undefined) throw this.failure;
    return this.drafts;
  }
}

/**
 * 設定した出力を返す、AI の代わりのコア度の採点。failure を設定すると、その誤りを投げる。
 * uniformCoreness を設定すると、リクエストされたすべてのプロセスにその点数を付けて返す。
 */
export class FakeCorenessScorer implements CorenessScorer {
  scores: ProcessCoreness[] = [];
  uniformCoreness: number | undefined;
  failure: Error | undefined;

  async scoreCoreness(request: CorenessScoringRequest): Promise<ProcessCoreness[]> {
    if (this.failure !== undefined) throw this.failure;
    const uniformCoreness = this.uniformCoreness;
    if (uniformCoreness === undefined) return this.scores;
    return request.processes.map((process) => ({ processId: process.processId, coreness: uniformCoreness }));
  }
}

/** 設定した出力を返す、AI の代わりのプロセスのつながりの読み取り。failure を設定すると、その誤りを投げる。 */
export class FakeProcessLinkReader implements ProcessLinkReader {
  links: ProcessLink[] = [];
  failure: Error | undefined;

  async readProcessLinks(): Promise<ProcessLink[]> {
    if (this.failure !== undefined) throw this.failure;
    return this.links;
  }
}

/**
 * AI の代わりの間接業務の読み取り。対象ごとに、問題の要約を返す。
 * analyses を設定すると、対象に関わらずその出力を返す。failure を設定すると、その誤りを投げる。
 */
export class FakeIndirectTaskAnalyzer implements IndirectTaskAnalyzer {
  analyses: IndirectTaskAnalysisDraft[] | undefined;
  failure: Error | undefined;

  async analyzeIndirectTasks(request: IndirectTaskAnalysisRequest): Promise<IndirectTaskAnalysisDraft[]> {
    if (this.failure !== undefined) throw this.failure;
    return (
      this.analyses ??
      request.targets.map((target) => ({ targetId: target.id, problemSummary: "紙の申請が滞る", productFits: [] }))
    );
  }
}

/**
 * AI の代わりの提案の生成。対象ごとに、既定の提案文を返す。
 * draft を設定すると、対象に関わらずその出力を返す。failure を設定すると、その誤りを投げる。
 */
export class FakeInvestmentProposer implements InvestmentProposer {
  draft: InvestmentProposalTextDraft | undefined;
  failure: Error | undefined;

  async proposeInvestments(request: InvestmentProposalRequest): Promise<InvestmentProposalTextDraft> {
    if (this.failure !== undefined) throw this.failure;
    return (
      this.draft ?? {
        targetProposals: request.targets.map((target) => createProposalText(target.id)),
        utilizationIdeas: [],
      }
    );
  }
}

/** 決めた現在時刻を返す。 */
export class FixedClock implements Clock {
  constructor(private readonly instant: Date) {}

  getCurrentTime(): Date {
    return this.instant;
  }
}

/** 日ごと・接続元ごとの件数をメモリ上で数える、AI を呼ぶ操作の回数のカウンタの代わり。 */
export class InMemoryAiUsageCounter implements AiUsageCounter, AiUsageLimitChecker {
  private readonly counts = new Map<string, number>();

  private judgeAiOperation(totalKey: string, clientKey: string, limits: DailyAiOperationLimits): AiUsageDecision {
    return judgeDailyLimit(
      { total: this.counts.get(totalKey) ?? 0, perClient: this.counts.get(clientKey) ?? 0 },
      limits,
    );
  }

  async consumeAiOperation(
    day: string,
    clientAddress: string,
    limits: DailyAiOperationLimits,
  ): Promise<AiUsageDecision> {
    const totalKey = `${day}:total`;
    const clientKey = `${day}:client:${clientAddress}`;
    const decision = this.judgeAiOperation(totalKey, clientKey, limits);
    if (!decision.isAllowed) return decision;
    this.counts.set(totalKey, (this.counts.get(totalKey) ?? 0) + 1);
    this.counts.set(clientKey, (this.counts.get(clientKey) ?? 0) + 1);
    return decision;
  }

  async checkAiOperationLimit(
    day: string,
    clientAddress: string,
    limits: DailyAiOperationLimits,
  ): Promise<AiUsageDecision> {
    return this.judgeAiOperation(`${day}:total`, `${day}:client:${clientAddress}`, limits);
  }
}

/** 上限に達したときの誤りを設定できる、AI を呼ぶ操作の回数の確認の代わり。 */
export class FakeConsumeAiOperation {
  failure: DailyLimitReachedError | undefined;

  readonly consume: ConsumeAiOperation = async () => {
    if (this.failure !== undefined) throw this.failure;
  };
}
