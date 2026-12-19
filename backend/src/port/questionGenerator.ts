import type { QuestionDraft, QuestionProcess } from "../domain/question";

/** 質問生成に渡す内容。 */
export type QuestionGenerationRequest = {
  readonly businessName: string;
  readonly businessModelName: string;
  readonly strengths: readonly string[];
  readonly processes: readonly QuestionProcess[];
};

/** 価値創出のプロセスと強みの組ごとの質問と回答例を、AI で生成する。 */
export interface QuestionGenerator {
  /** AI を呼び出せないときは AiUnavailableError、出力を読み取れないときは AiOutputInvalidError になる。 */
  generateQuestions(request: QuestionGenerationRequest): Promise<QuestionDraft[]>;
}
