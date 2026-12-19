import type { StrengthAnswer, Systemization } from "../domain/diagnosisAnswers";
import type { ProcessLink } from "../domain/processLink";

/** つながりを読み取る固有プロセスと、回答。価値創出のプロセスは強みの回答を持つ。 */
export type ProcessLinkTarget = {
  readonly processId: string;
  readonly processName: string;
  readonly answers: readonly StrengthAnswer[] | undefined;
  readonly systemization: Systemization;
};

/** プロセスのつながりの読み取りに渡す内容。 */
export type ProcessLinkRequest = {
  readonly processes: readonly ProcessLinkTarget[];
};

/** 回答されたプロセスのつながり（起点と終点の組）を、AI で読み取る。 */
export interface ProcessLinkReader {
  /** AI を呼び出せないときは AiUnavailableError、出力を読み取れないときは AiOutputInvalidError になる。 */
  readProcessLinks(request: ProcessLinkRequest): Promise<ProcessLink[]>;
}
