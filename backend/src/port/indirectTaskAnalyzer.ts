import type { IndirectTaskAnalysisDraft, IndirectTaskAnalysisRequest } from "../domain/indirectTaskAnalysis";

/** 間接業務の困りごとから解決すべき問題を読み取り、間接部門向けの製品が解消できるかを、AI で判定する。 */
export interface IndirectTaskAnalyzer {
  /** AI を呼び出せないときは AiUnavailableError、出力を読み取れないときは AiOutputInvalidError になる。 */
  analyzeIndirectTasks(request: IndirectTaskAnalysisRequest): Promise<IndirectTaskAnalysisDraft[]>;
}
