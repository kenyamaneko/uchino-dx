import { AiOutputInvalidError } from "./errors";

/** 質問を作る対象の価値創出のプロセス。 */
export type QuestionProcess = {
  readonly id: string;
  readonly name: string;
};

/** 固有プロセスと強みの組に対する質問と回答例。 */
export type GeneratedQuestion = {
  readonly processId: string;
  readonly strength: string;
  readonly question: string;
  readonly answerExample: string;
};

/** AI が作った質問。強みは入力の強みの何番目か（0から）で対応を示す。 */
export type QuestionDraft = {
  readonly processId: string;
  readonly strengthIndex: number;
  readonly question: string;
  readonly answerExample: string;
};

/**
 * AI が作った質問が、固有プロセスと強みの組ごとにちょうど1問ずつあることを確かめ、強みの文に直す。
 * 対象外のプロセスID・強みの番号、重複、欠けがあるときは AiOutputInvalidError になる。
 */
export function resolveGeneratedQuestions(
  processes: readonly QuestionProcess[],
  strengths: readonly string[],
  drafts: readonly QuestionDraft[],
): GeneratedQuestion[] {
  const processIds = new Set(processes.map((process) => process.id));
  const generated = new Map<string, GeneratedQuestion>();
  for (const draft of drafts) {
    const strength = strengths[draft.strengthIndex];
    if (!processIds.has(draft.processId) || strength === undefined || !Number.isInteger(draft.strengthIndex)) {
      throw new AiOutputInvalidError(
        `質問が、対象外のプロセスまたは強みを指している: ${draft.processId} ${draft.strengthIndex}`,
      );
    }
    const key = `${draft.processId}:${draft.strengthIndex}`;
    if (generated.has(key)) {
      throw new AiOutputInvalidError(`同じプロセスと強みの組の質問が重複している: ${key}`);
    }
    generated.set(key, {
      processId: draft.processId,
      strength,
      question: draft.question,
      answerExample: draft.answerExample,
    });
  }
  const ordered: GeneratedQuestion[] = [];
  for (const process of processes) {
    for (let strengthIndex = 0; strengthIndex < strengths.length; strengthIndex += 1) {
      const question = generated.get(`${process.id}:${strengthIndex}`);
      if (question === undefined) {
        throw new AiOutputInvalidError(`プロセスと強みの組の質問が無い: ${process.id} ${strengthIndex}`);
      }
      ordered.push(question);
    }
  }
  return ordered;
}
