import type { StrengthAnswer, Systemization } from "../domain/diagnosisAnswers";
import type { ProcessLink } from "../domain/processLink";
import { resolveAnsweredProcesses } from "../domain/processSelection";
import type { BusinessChoicesReader } from "../port/businessChoicesReader";
import type { DiagnosisInputReader } from "../port/diagnosisInputReader";
import type { ProcessLinkReader, ProcessLinkTarget } from "../port/processLinkReader";
import type { ConsumeAiOperation } from "./aiOperationLimiter";
import { findBusinessContext } from "./findBusinessContext";

/** つながりの読み取りの入力。回答された固有プロセスだけを持つ。 */
export type ReadProcessLinksInput = {
  readonly businessId: string;
  readonly valueCreationProcesses: readonly {
    readonly processId: string;
    readonly answers: readonly StrengthAnswer[];
    readonly systemization: Systemization;
  }[];
  readonly laborSavingProcesses: readonly {
    readonly processId: string;
    readonly systemization: Systemization;
  }[];
};

/**
 * 回答されたプロセスのつながり（起点と終点の組）を読み取る。つながりを持てるのは2つ以上の固有プロセスの間だけなので、
 * 固有プロセスが1つ以下のときは AI を呼ばず、空の一覧を返す。
 * ビジネスが見つからないときは BusinessNotFoundError、固有プロセスが対象にないときは InvalidDiagnosisRequestError、
 * 1日あたりの AI を呼ぶ操作の回数の上限に達したときは DailyLimitReachedError、AI の失敗は AiUnavailableError・AiOutputInvalidError になる。
 * 操作の回数には、AI を呼ばずに空の一覧を返す場合は数えない。
 */
export type ReadProcessLinks = (input: ReadProcessLinksInput, clientAddress: string) => Promise<ProcessLink[]>;

type ReadProcessLinksDependencies = {
  readonly businessChoicesReader: BusinessChoicesReader;
  readonly diagnosisInputReader: DiagnosisInputReader;
  readonly processLinkReader: ProcessLinkReader;
  readonly consumeAiOperation: ConsumeAiOperation;
};

const MIN_PROCESS_COUNT_FOR_LINKS = 2;

/** プロセスのつながりを読み取る操作を、読み取り元と AI を使って組み立てる。 */
export function createReadProcessLinks(dependencies: ReadProcessLinksDependencies): ReadProcessLinks {
  return async (input, clientAddress) => {
    const { diagnosisInput } = await findBusinessContext(
      dependencies.businessChoicesReader,
      dependencies.diagnosisInputReader,
      input.businessId,
    );
    const valueCreationProcesses = resolveAnsweredProcesses(
      diagnosisInput.processes,
      "value_creation",
      input.valueCreationProcesses,
    );
    const laborSavingProcesses = resolveAnsweredProcesses(
      diagnosisInput.processes,
      "labor_saving",
      input.laborSavingProcesses,
    );
    const targets: ProcessLinkTarget[] = [
      ...valueCreationProcesses.map(({ process, answer }) => ({
        processId: process.id,
        processName: process.name,
        answers: answer.answers,
        systemization: answer.systemization,
      })),
      ...laborSavingProcesses.map(({ process, answer }) => ({
        processId: process.id,
        processName: process.name,
        answers: undefined,
        systemization: answer.systemization,
      })),
    ];
    if (targets.length < MIN_PROCESS_COUNT_FOR_LINKS) return [];
    await dependencies.consumeAiOperation(clientAddress);
    return dependencies.processLinkReader.readProcessLinks({ processes: targets });
  };
}
