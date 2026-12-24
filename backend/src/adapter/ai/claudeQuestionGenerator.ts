import { FREE_TEXT_MAX_LENGTH } from "@uchino-dx/api-contract";
import { z } from "zod";
import type { QuestionDraft } from "../../domain/question";
import type { QuestionGenerationRequest, QuestionGenerator } from "../../port/questionGenerator";
import { CLAUDE_MODELS, type ClaudeClient, requestStructuredOutput } from "./claudeClient";
import { INPUT_HANDLING_INSTRUCTION, PLAIN_LANGUAGE_INSTRUCTION, UNKNOWN_ANSWER_TEXT } from "./prompts";

const MAX_OUTPUT_TOKENS = 16000;

const questionsSchema = z.object({
  questions: z.array(
    z.object({
      processId: z.string(),
      strengthNumber: z.number(),
      question: z.string(),
      answerExample: z.string(),
    }),
  ),
});

const SYSTEM_PROMPT = `あなたは、中小企業の経営者に業務の聞き取りをする、IT投資診断のアシスタントです。
${INPUT_HANDLING_INSTRUCTION}
${PLAIN_LANGUAGE_INSTRUCTION}

入力は、ビジネスとビジネスモデルの名前、お客様が自社を選ぶ理由（強み）の一覧、診断対象の価値創出の固有プロセスの一覧です。
各固有プロセスと各強みの組について、質問と回答例を1つずつ作ってください。組の数は、固有プロセスの数×強みの数です。すべての組について、ちょうど1つずつ作ります。

質問の書き方:
- 「{固有プロセス名}のプロセスで、」から書き始める。
- その固有プロセスと強みとの関係と、具体的な工夫を聞く。
- 強みと関連があると決めつけない。関連がなければ「${UNKNOWN_ANSWER_TEXT}」と答えられる聞き方にする。
- 経営者が答えやすい、短い平易な文にする。

回答例の書き方:
- そのビジネスで実際にありそうな具体的な工夫を1つ、${FREE_TEXT_MAX_LENGTH}文字以内で書く。

出力の書き方:
- processId は、入力の固有プロセスのIDをそのまま使う。
- strengthNumber は、入力の強みの番号（1から）を使う。`;

/** Claude Haiku 4.5 で、価値創出の固有プロセスと強みの組ごとの質問と回答例を生成する。 */
export class ClaudeQuestionGenerator implements QuestionGenerator {
  constructor(private readonly client: ClaudeClient) {}

  async generateQuestions(request: QuestionGenerationRequest): Promise<QuestionDraft[]> {
    const output = await requestStructuredOutput(this.client, {
      model: CLAUDE_MODELS.haiku,
      system: SYSTEM_PROMPT,
      userContent: JSON.stringify({
        ビジネス: request.businessName,
        ビジネスモデル: request.businessModelName,
        強み: request.strengths.map((strength, index) => ({ 番号: index + 1, 内容: strength })),
        固有プロセス: request.processes.map((process) => ({ ID: process.id, 名称: process.name })),
      }),
      schema: questionsSchema,
      maxTokens: MAX_OUTPUT_TOKENS,
    });
    return output.questions.map((question) => ({
      processId: question.processId,
      strengthIndex: question.strengthNumber - 1,
      question: question.question,
      answerExample: question.answerExample,
    }));
  }
}
