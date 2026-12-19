import type { IndirectTaskAnalysisDraft } from "../domain/indirectTaskAnalysis";
import type { InvestmentProposalRequest, InvestmentProposalTextDraft } from "../domain/investmentProposal";

/** 固有プロセスの製品の適合・提案文・導入後の活用案を、AI でまとめて生成する。 */
export interface InvestmentProposer {
  /**
   * 間接業務の対象は、先に行った間接業務の読み取り（問題の要約と製品の適合）をもとに、提案文を書く。
   * AI を呼び出せないときは AiUnavailableError、出力を読み取れないときは AiOutputInvalidError になる。
   */
  proposeInvestments(
    request: InvestmentProposalRequest,
    indirectTaskAnalyses: readonly IndirectTaskAnalysisDraft[],
  ): Promise<InvestmentProposalTextDraft>;
}
