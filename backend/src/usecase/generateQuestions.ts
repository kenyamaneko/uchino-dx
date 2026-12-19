import { InvalidDiagnosisRequestError } from "../domain/errors";
import { resolveAnsweredProcesses } from "../domain/processSelection";
import { type GeneratedQuestion, resolveGeneratedQuestions } from "../domain/question";
import type { BusinessChoicesReader } from "../port/businessChoicesReader";
import type { DiagnosisInputReader } from "../port/diagnosisInputReader";
import type { QuestionGenerator } from "../port/questionGenerator";
import { logWarn } from "../utils/logger";
import type { ConsumeAiOperation } from "./aiOperationLimiter";
import { findBusinessContext } from "./findBusinessContext";

/** 質問生成の入力。 */
export type GenerateQuestionsInput = {
  readonly businessId: string;
  readonly strengths: readonly string[];
  readonly processIds: readonly string[];
};

/**
 * 選んだ価値創出のプロセスと強みの組ごとに、質問と回答例を生成する。AI が作れなかった組の質問は、含めずに Warn ログへ残す。
 * 1問も作れなかったときは AiOutputInvalidError になる。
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
    const { questions, missingPairs } = resolveGeneratedQuestions(processes, strengths, drafts);
    if (missingPairs.length > 0) {
      // 強みは利用者の入力で、Workers のログに残す内容を増やさないため、強みの文ではなく番号を残す。
      logWarn("AI が質問を作れなかった固有プロセスと強みの組がある", { businessId, missingPairs });
    }
    return questions;
  };
}
