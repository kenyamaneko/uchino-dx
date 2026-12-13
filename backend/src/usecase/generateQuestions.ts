import { InvalidDiagnosisRequestError } from "../domain/errors";
import { resolveAnsweredProcesses } from "../domain/processSelection";
import { type GeneratedQuestion, resolveGeneratedQuestions } from "../domain/question";
import type { BusinessChoicesReader } from "../port/businessChoicesReader";
import type { DiagnosisInputReader } from "../port/diagnosisInputReader";
import type { QuestionGenerator } from "../port/questionGenerator";
import type { ConsumeAiOperation } from "./aiOperationLimiter";
import { findBusinessContext } from "./findBusinessContext";

/** 質問生成の入力。 */
export type GenerateQuestionsInput = {
  readonly businessId: string;
  readonly strengths: readonly string[];
  readonly processIds: readonly string[];
};

/**
 * 選んだ価値創出のプロセスと強みの組ごとに、質問と回答例を生成する。
 * ビジネスが見つからないときは BusinessNotFoundError、固有プロセスが対象にないときは InvalidDiagnosisRequestError、
 * 1日あたりの AI を呼ぶ操作の回数の上限に達したときは DailyLimitReachedError、AI の失敗は AiUnavailableError・AiOutputInvalidError になる。
 */
export type GenerateQuestions = (input: GenerateQuestionsInput, clientAddress: string) => Promise<GeneratedQuestion[]>;

type GenerateQuestionsDependencies = {
  readonly businessChoicesReader: BusinessChoicesReader;
  readonly diagnosisInputReader: DiagnosisInputReader;
  readonly questionGenerator: QuestionGenerator;
  readonly consumeAiOperation: ConsumeAiOperation;
};

/** 質問を生成する操作を、読み取り元と AI を使って組み立てる。 */
export function createGenerateQuestions(dependencies: GenerateQuestionsDependencies): GenerateQuestions {
  return async ({ businessId, strengths, processIds }, clientAddress) => {
    const { business, businessModel, diagnosisInput } = await findBusinessContext(
      dependencies.businessChoicesReader,
      dependencies.diagnosisInputReader,
      businessId,
    );
    if (processIds.length === 0) throw new InvalidDiagnosisRequestError("質問を作るプロセスが選ばれていない");
    const processes = resolveAnsweredProcesses(
      diagnosisInput.processes,
      "value_creation",
      processIds.map((processId) => ({ processId })),
    ).map(({ process }) => ({ id: process.id, name: process.name }));
    await dependencies.consumeAiOperation(clientAddress);
    const drafts = await dependencies.questionGenerator.generateQuestions({
      businessName: business.name,
      businessModelName: businessModel.name,
      strengths,
      processes,
    });
    return resolveGeneratedQuestions(processes, strengths, drafts);
  };
}
