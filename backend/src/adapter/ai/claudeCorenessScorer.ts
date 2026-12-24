import { z } from "zod";
import { CORENESS_MAX, CORENESS_MIN, type ProcessCoreness } from "../../domain/coreness";
import type { CorenessScorer, CorenessScoringRequest } from "../../port/corenessScorer";
import { CLAUDE_MODELS, type ClaudeClient, requestStructuredOutput } from "./claudeClient";
import { describeStrengthAnswers, INPUT_HANDLING_INSTRUCTION, UNKNOWN_ANSWER_TEXT } from "./prompts";

const MAX_OUTPUT_TOKENS = 4000;

const scoresSchema = z.object({
  scores: z.array(z.object({ processId: z.string(), coreness: z.number() })),
});

const SYSTEM_PROMPT = `あなたは、中小企業のIT投資診断で、業務のコア度を採点するアシスタントです。
${INPUT_HANDLING_INSTRUCTION}

入力は、お客様が自社を選ぶ理由（強み）の一覧と、診断対象の固有プロセスごとの質問と回答です。
回答にある工夫が、顧客に選ばれる理由（強み）にどの程度寄与するかを、次のコア度の評価基準に従い、固有プロセスごとに採点してください。

コア度の評価基準:
- 0点: 自社の強みと関係しない
- 1点: 自社の強みを間接的に支える
- 2点: 自社の強みの一部を直接生んでいる
- 3点: 自社の強みの大部分を直接生んでいる

採点の方法:
- 強みごとの回答を、その強みと結び付くかどうかを根拠にして評価し、固有プロセスのコア度は、根拠のある最高点にする。
- 回答に、強みとの関係を示す根拠が無いときは、0点にする。回答の長さや丁寧さでは採点しない。
- 「${UNKNOWN_ANSWER_TEXT}」の回答は、評価しない。
- 入力のすべての固有プロセスを、1つずつ採点する。processId は、入力の固有プロセスのIDをそのまま使う。coreness は${CORENESS_MIN}から${CORENESS_MAX}の整数にする。

scores の並び:
- scores は、自社の強みを生むことへより寄与している固有プロセスから順に並べる。先頭が、最も寄与している固有プロセスである。
- 点数が同じ固有プロセスの間も、この基準で順序を決める。`;

/** Claude Haiku 4.5 で、価値創出の固有プロセスのコア度を採点し、AI がコア度の高い順に並べる。 */
export class ClaudeCorenessScorer implements CorenessScorer {
  constructor(private readonly client: ClaudeClient) {}

  async scoreCoreness(request: CorenessScoringRequest): Promise<ProcessCoreness[]> {
    const output = await requestStructuredOutput(this.client, {
      model: CLAUDE_MODELS.haiku,
      system: SYSTEM_PROMPT,
      userContent: JSON.stringify({
        強み: request.strengths,
        固有プロセス: request.processes.map((process) => ({
          ID: process.processId,
          名称: process.processName,
          回答: describeStrengthAnswers(process.answers),
        })),
      }),
      schema: scoresSchema,
      maxTokens: MAX_OUTPUT_TOKENS,
    });
    return output.scores;
  }
}
