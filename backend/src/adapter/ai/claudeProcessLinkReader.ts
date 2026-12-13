import { z } from "zod";
import type { ProcessLink } from "../../domain/processLink";
import type { ProcessLinkReader, ProcessLinkRequest } from "../../port/processLinkReader";
import { CLAUDE_MODELS, type ClaudeClient, requestStructuredOutput } from "./claudeClient";
import { describeStrengthAnswers, describeSystemization, INPUT_HANDLING_INSTRUCTION } from "./prompts";

const MAX_OUTPUT_TOKENS = 4000;

const linksSchema = z.object({
  links: z.array(z.object({ fromProcessId: z.string(), toProcessId: z.string() })),
});

const SYSTEM_PROMPT = `あなたは、中小企業の業務の流れを読み取る、IT投資診断のアシスタントです。
${INPUT_HANDLING_INSTRUCTION}

入力は、回答されたプロセスのID・名称と、プロセスごとの強みの回答・システム化状況です。
プロセス名と回答からプロセスの意味を読み取り、業務の流れとして前後につながるプロセスを、起点と終点の組で示してください。

- 起点は、業務の流れで先に行うプロセス、終点は、その次に行うプロセスにする。
- 入力に含まれるプロセスIDだけを使う。入力にないプロセスは作らない。
- 前後のつながりが読み取れない組は、示さない。`;

/** Claude Haiku 4.5 で、回答されたプロセスのつながり（起点と終点の組）を読み取る。 */
export class ClaudeProcessLinkReader implements ProcessLinkReader {
  constructor(private readonly client: ClaudeClient) {}

  async readProcessLinks(request: ProcessLinkRequest): Promise<ProcessLink[]> {
    const output = await requestStructuredOutput(this.client, {
      model: CLAUDE_MODELS.haiku,
      system: SYSTEM_PROMPT,
      userContent: JSON.stringify({
        プロセス: request.processes.map((process) => ({
          ID: process.processId,
          名称: process.processName,
          ...(process.answers === undefined ? {} : { 強みの回答: describeStrengthAnswers(process.answers) }),
          システム化状況: describeSystemization(process.systemization),
        })),
      }),
      schema: linksSchema,
      maxTokens: MAX_OUTPUT_TOKENS,
    });
    return output.links;
  }
}
