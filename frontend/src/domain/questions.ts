import type { GeneratedQuestion } from "@uchino-dx/api-contract";

const PAIR_KEY_SEPARATOR = "\u0000";

/** 固有プロセスと強みの組を表すキー。 */
export function buildQuestionKey(processId: string, strength: string): string {
  return `${processId}${PAIR_KEY_SEPARATOR}${strength}`;
}

/** 質問がまだ無い、固有プロセスと強みの組。 */
export function findMissingQuestionPairs(
  questions: readonly GeneratedQuestion[],
  strengths: readonly string[],
  processIds: readonly string[],
): readonly { readonly processId: string; readonly strength: string }[] {
  const existingKeys = new Set(questions.map((question) => buildQuestionKey(question.processId, question.strength)));
  return processIds.flatMap((processId) =>
    strengths
      .filter((strength) => !existingKeys.has(buildQuestionKey(processId, strength)))
      .map((strength) => ({ processId, strength })),
  );
}

/** 生成した質問を、すでにある質問に足す。 */
export function mergeGeneratedQuestions(
  existing: readonly GeneratedQuestion[],
  generated: readonly GeneratedQuestion[],
): readonly GeneratedQuestion[] {
  const existingKeys = new Set(existing.map((question) => buildQuestionKey(question.processId, question.strength)));
  const added = generated.filter(
    (question) => !existingKeys.has(buildQuestionKey(question.processId, question.strength)),
  );
  // 回答済みの質問を変えないため、すでにある組の質問は、生成した質問で置き換えない。
  return [...existing, ...added];
}

/** 固有プロセスと強みの組の質問。 */
export function findQuestion(
  questions: readonly GeneratedQuestion[],
  processId: string,
  strength: string,
): GeneratedQuestion | undefined {
  return questions.find((question) => question.processId === processId && question.strength === strength);
}
