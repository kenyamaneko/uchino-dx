/** 質問生成 API のリクエスト。strengths は1件から3件で、processIds は選んだ価値創出のプロセスのID（1件以上、重複なし）。 */
export type GenerateQuestionsRequest = {
  readonly businessId: string;
  readonly strengths: readonly string[];
  readonly processIds: readonly string[];
};

/** 固有プロセスと強みの組に対する質問と回答例。 */
export type GeneratedQuestion = {
  readonly processId: string;
  readonly strength: string;
  readonly question: string;
  readonly answerExample: string;
};

/**
 * 質問生成 API の応答。固有プロセスと強みの組ごとに1問ずつ。
 * AI が質問を作れなかった組は含まない。1問も作れなかったときは、ai_output_invalid のエラーになる。
 */
export type GenerateQuestionsResponse = {
  readonly questions: readonly GeneratedQuestion[];
};
