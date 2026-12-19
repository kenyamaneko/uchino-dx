import type { ProcessCoreness } from "../domain/coreness";
import type { StrengthAnswer } from "../domain/diagnosisAnswers";

/** 採点をリクエストする固有プロセスと、強みごとの回答。 */
export type CorenessScoringProcess = {
  readonly processId: string;
  readonly processName: string;
  readonly answers: readonly StrengthAnswer[];
};

/** 採点に渡す内容。 */
export type CorenessScoringRequest = {
  readonly strengths: readonly string[];
  readonly processes: readonly CorenessScoringProcess[];
};

/** 価値創出のプロセスのコア度を、AI で採点する。 */
export interface CorenessScorer {
  /**
   * 採点をリクエストした固有プロセスの採点結果を、AI がコア度の高い順に並べた順（先頭が最もコア度が高い）で返す。
   * AI を呼び出せないときは AiUnavailableError、出力を読み取れないときは AiOutputInvalidError になる。
   */
  scoreCoreness(request: CorenessScoringRequest): Promise<ProcessCoreness[]>;
}
