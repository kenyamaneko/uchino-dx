import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import {
  buildClaudeAnswerText,
  buildClaudeMessageStream,
  CLAUDE_OVERLOADED_RESPONSE,
  type ClaudeAnswerRules,
  type ClaudeRequestBody,
  type ClaudeRequestKind,
  detectClaudeRequestKind,
  type ProductFitAnswer,
  type TargetProposalAnswer,
  type UtilizationIdeaAnswer,
} from "../../test/claudeApiMock";
import { findFreePort, LOCAL_HOST } from "../scripts/freePort";

const MESSAGES_PATH = "/v1/messages";
const OK_STATUS = 200;
const NOT_FOUND_STATUS = 404;
const INTERNAL_ERROR_STATUS = 500;
const UNUSABLE_ANSWER_TEXT = "これは JSON ではない文章です。";

/** AI の状態。unavailable は AI を利用できない状態、unusable は AI から使える回答を得られない状態。 */
export type ClaudeAvailability = "available" | "unavailable" | "unusable";

/** AI のモックが受けた要求。body は要求の本文の全体。 */
export type ReceivedClaudeRequest = {
  readonly kind: ClaudeRequestKind;
  readonly body: string;
};

/** ケースが指定する AI の回答。指定の無い対象と項目は、基本の回答にする。対象は ID で指定する。 */
export type ClaudeAnswers = {
  readonly questions?: Readonly<Record<string, { readonly question: string; readonly answerExample: string }>>;
  readonly coreness?: Readonly<Record<string, number>>;
  readonly issueDegrees?: Readonly<Record<string, number>>;
  readonly analyses?: Readonly<
    Record<string, { readonly problemSummary: string; readonly productFits: readonly ProductFitAnswer[] }>
  >;
  readonly targetProposals?: Readonly<Record<string, TargetProposalAnswer>>;
  readonly utilizationIdeas?: readonly UtilizationIdeaAnswer[];
};

/** Claude API のモック。回答と状態は、テストの途中で差し替えられる。 */
export type ClaudeMockServer = {
  readonly url: string;
  readonly port: number;
  answers: ClaudeAnswers;
  availability: ClaudeAvailability;
  readonly receivedRequests: readonly ReceivedClaudeRequest[];
  /** モックが回答を作れなかった要求の内容。 */
  readonly problems: readonly string[];
  readonly close: () => Promise<void>;
};

function readCoreness(answers: ClaudeAnswers, processId: string): number {
  const coreness = answers.coreness?.[processId];
  if (coreness === undefined) throw new Error(`採点の点数の指定が無い固有プロセス: ${processId}`);
  return coreness;
}

function buildAnswerRules(answers: ClaudeAnswers): ClaudeAnswerRules {
  return {
    question: (processId) => answers.questions?.[processId],
    coreness: (processId) => readCoreness(answers, processId),
    issueDegree: (targetId) => answers.issueDegrees?.[targetId] ?? 2,
    analysis: (targetId) => answers.analyses?.[targetId],
    targetProposal: (targetId) => answers.targetProposals?.[targetId],
    utilizationIdeas: answers.utilizationIdeas,
  };
}

async function readBody(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}

function sendMessageStream(response: ServerResponse, text: string): void {
  response.writeHead(OK_STATUS, { "content-type": "text/event-stream" });
  response.end(buildClaudeMessageStream(text));
}

/** Claude API のモックを、空いているポートで起動する。 */
export async function startClaudeMockServer(): Promise<ClaudeMockServer> {
  const port = await findFreePort();
  const receivedRequests: ReceivedClaudeRequest[] = [];
  const problems: string[] = [];

  async function respondToClaudeRequest(request: IncomingMessage, response: ServerResponse): Promise<void> {
    if (request.url !== MESSAGES_PATH || request.method !== "POST") {
      problems.push(`モックが知らない要求: ${request.method} ${request.url}`);
      return sendJson(response, NOT_FOUND_STATUS, {});
    }
    const rawBody = await readBody(request);
    const body = JSON.parse(rawBody) as ClaudeRequestBody;
    const kind = detectClaudeRequestKind(body);
    receivedRequests.push({ kind, body: rawBody });
    if (mock.availability === "unavailable") {
      return sendJson(response, CLAUDE_OVERLOADED_RESPONSE.status, CLAUDE_OVERLOADED_RESPONSE.body);
    }
    if (mock.availability === "unusable") return sendMessageStream(response, UNUSABLE_ANSWER_TEXT);
    const content = body.messages[0]?.content ?? "";
    sendMessageStream(response, buildClaudeAnswerText(kind, content, buildAnswerRules(mock.answers)));
  }

  const server = createServer((request, response) => {
    respondToClaudeRequest(request, response).catch((error: unknown) => {
      problems.push(String(error));
      sendJson(response, INTERNAL_ERROR_STATUS, {});
    });
  });
  const mock: ClaudeMockServer = {
    url: `http://${LOCAL_HOST}:${port}`,
    port,
    answers: {},
    availability: "available",
    receivedRequests,
    problems,
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, LOCAL_HOST, resolve);
  });
  return mock;
}
