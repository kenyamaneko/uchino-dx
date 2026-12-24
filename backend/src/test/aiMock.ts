import { env } from "cloudflare:workers";
import { expect, vi } from "vitest";
import {
  buildClaudeAnswerText,
  buildClaudeMessageStream,
  CLAUDE_OVERLOADED_RESPONSE,
  type ClaudeAnswerRules,
  type ClaudeRequestBody,
  type ClaudeRequestKind,
  detectClaudeRequestKind,
  type ProductFitAnswer,
} from "../../../test/claudeApiMock";

/** AI に届いた要求。content は、AI に渡した対象の JSON の文字列。 */
export type AiRequest = { readonly kind: ClaudeRequestKind; readonly content: string };

/** 基本の回答から変える内容。製品の適合と候補は、対象の ID ごとに指定する。 */
export type AiAnswers = {
  readonly coreness?: number;
  readonly issueDegrees?: Readonly<Record<string, number>>;
  readonly questionStrengthNumbers?: readonly number[];
  readonly processProductFits?: Readonly<Record<string, readonly ProductFitAnswer[]>>;
  readonly indirectTaskProductFits?: Readonly<Record<string, readonly ProductFitAnswer[]>>;
  readonly candidateProductIds?: Readonly<Record<string, readonly string[]>>;
  readonly utilizationIdeas?: readonly {
    readonly productId: string;
    readonly processId: string;
    readonly idea: string;
  }[];
};

const DEFAULT_CORENESS = 3;
const DEFAULT_ISSUE_DEGREE = 2;

function buildAnswerRules(answers: AiAnswers): ClaudeAnswerRules {
  return {
    strengthNumbers: answers.questionStrengthNumbers,
    coreness: () => answers.coreness ?? DEFAULT_CORENESS,
    issueDegree: (targetId) => answers.issueDegrees?.[targetId] ?? DEFAULT_ISSUE_DEGREE,
    analysis: (targetId) => ({ productFits: answers.indirectTaskProductFits?.[targetId] }),
    targetProposal: (targetId) => ({
      productFits: answers.processProductFits?.[targetId],
      candidateProductIds: answers.candidateProductIds?.[targetId],
    }),
    utilizationIdeas: answers.utilizationIdeas,
  };
}

function createStreamResponse(text: string): Response {
  return new Response(buildClaudeMessageStream(text), {
    status: 200,
    headers: { "content-type": "text/event-stream" },
  });
}

function createOverloadedResponse(): Response {
  return Response.json(CLAUDE_OVERLOADED_RESPONSE.body, { status: CLAUDE_OVERLOADED_RESPONSE.status });
}

/** AI (Claude API) への通信をモックにする。指定の無い回答は、基本の回答にする。 */
export function mockAi(answers: AiAnswers = {}) {
  const requests: AiRequest[] = [];
  const answerNormally = ({ kind, content }: AiRequest) =>
    createStreamResponse(buildClaudeAnswerText(kind, content, buildAnswerRules(answers)));
  let respond: (request: AiRequest) => Response = answerNormally;
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const request = new Request(input, init);
    expect(`${request.method} ${request.url}`).toBe(`POST ${env.AI_GATEWAY_BASE_URL}/v1/messages`);
    const body = await request.json<ClaudeRequestBody>();
    const aiRequest = { kind: detectClaudeRequestKind(body), content: body.messages[0]?.content ?? "" };
    requests.push(aiRequest);
    return respond(aiRequest);
  });
  return {
    requests,
    makeUnavailable: () => {
      respond = createOverloadedResponse;
    },
    makeAvailable: () => {
      respond = answerNormally;
    },
    answerWithText: (text: string) => {
      respond = () => createStreamResponse(text);
    },
  };
}
