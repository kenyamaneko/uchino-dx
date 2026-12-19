import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { assertNever } from "../src/utils/assertNever";

export const FAKE_CLAUDE_CONTROL_PATHS = {
  failure: "/__control/failure",
  calls: "/__control/calls",
  reset: "/__control/reset",
  coreness: "/__control/coreness",
} as const;

const MESSAGES_PATH = "/anthropic/v1/messages";
const FAILURE_STATUS = 503;

/** 受け取った Claude API の呼び出し。 */
export type RecordedClaudeCall = {
  readonly kind: PromptKind;
  readonly model: string;
};

type PromptKind = "questions" | "coreness" | "processLinks" | "indirectTasks" | "proposals";

type Message = { readonly content: string };
type ClaudeRequestBody = { readonly model: string; readonly system: string; readonly messages: readonly Message[] };

const PROMPT_MARKERS: readonly (readonly [string, PromptKind])[] = [
  ["業務の聞き取りをする", "questions"],
  ["業務のコア度を採点する", "coreness"],
  ["業務の流れを読み取る", "processLinks"],
  ["間接業務の困りごとを読み取り", "indirectTasks"],
  ["IT導入の提案をまとめる", "proposals"],
];

function detectKind(system: string): PromptKind {
  const found = PROMPT_MARKERS.find(([marker]) => system.includes(marker));
  if (found === undefined) throw new Error(`フェイクが知らないプロンプト: ${system.slice(0, 60)}`);
  return found[1];
}

type Entry = Readonly<Record<string, unknown>>;
type UserInput = Readonly<Record<string, readonly Entry[] | readonly string[]>>;

function listEntries(input: UserInput, key: string): readonly Entry[] {
  return (input[key] ?? []) as readonly Entry[];
}

function readFirstEvidenceUrl(product: Entry): string {
  const urls = product.根拠URL;
  return Array.isArray(urls) ? String(urls[0]) : String(urls);
}

function buildProductFit(product: Entry) {
  return {
    productId: String(product.製品ID),
    fit: "fits",
    capabilities: `${String(product.製品名)}で、回答の要件に対応できる`,
    requiredSetup: "",
    missingRequirements: [],
    confirmations: [],
    evidenceUrls: [readFirstEvidenceUrl(product)],
  };
}

const PRODUCTS_PER_TARGET = 2;
const DEFAULT_CORENESS = 3;

/** 呼び出しの種類ごとに、スキーマに合う決まった出力を作る。AI の出力の質は確かめない。 */
function buildOutput(kind: PromptKind, input: UserInput, coreness: number): unknown {
  switch (kind) {
    case "questions": {
      const strengths = listEntries(input, "強み");
      return {
        questions: listEntries(input, "固有プロセス").flatMap((process) =>
          strengths.map((strength) => ({
            processId: String(process.ID),
            strengthNumber: Number(strength.番号),
            question: `${String(process.名称)}のプロセスで、${String(strength.内容)}のために工夫していることを教えてください。`,
            answerExample: `${String(process.名称)}で、過去の記録を見直している`,
          })),
        ),
      };
    }
    case "coreness":
      return {
        scores: listEntries(input, "固有プロセス").map((process) => ({ processId: String(process.ID), coreness })),
      };
    case "processLinks": {
      const processes = listEntries(input, "固有プロセス");
      return {
        links: processes.slice(1).map((process, index) => ({
          fromProcessId: String(processes[index]?.ID),
          toProcessId: String(process.ID),
        })),
      };
    }
    case "indirectTasks": {
      const products = listEntries(input, "間接部門向けの製品候補").slice(0, PRODUCTS_PER_TARGET);
      return {
        analyses: listEntries(input, "間接業務の対象").map((target) => ({
          targetId: String(target.ID),
          problemSummary: `${String(target.名称)}の手作業に時間がかかっている`,
          productFits: products.map(buildProductFit),
        })),
      };
    }
    case "proposals": {
      const businessProducts = listEntries(input, "固有プロセスの製品候補").slice(0, PRODUCTS_PER_TARGET);
      const indirectFits = listEntries(input, "間接業務の読み取り結果");
      return {
        targetProposals: listEntries(input, "投資の対象").map((target) => {
          const isIndirect = target.種類 === "間接業務";
          const fits = isIndirect
            ? ((indirectFits.find((analysis) => analysis.ID === target.ID)?.製品の適合判定 ?? []) as readonly Entry[])
            : businessProducts.map(buildProductFit);
          const candidateProductIds = fits.map((fit) => String(fit.productId));
          return {
            targetId: String(target.ID),
            productFits: isIndirect ? [] : fits,
            implementationMethod: "パッケージ製品の導入",
            candidateProductIds,
            productConfirmation: candidateProductIds.length === 0 ? "" : "既存の業務の流れに合うか確認します。",
            summary: `${String(target.名称)}を仕組み化すること`,
            whatToDo: `${String(target.名称)}を支える製品を導入します。`,
            reason: `${String(target.名称)}の回答から、取り組む価値があります。`,
            benefit: "作業の手間が減り、確認に時間を使えます。",
          };
        }),
        utilizationIdeas: [],
      };
    }
    default:
      return assertNever(kind);
  }
}

function buildServerSentEvent(type: string, data: object): string {
  return `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
}

function buildMessageStream(text: string): string {
  return [
    buildServerSentEvent("message_start", {
      message: {
        id: "msg_scenario",
        type: "message",
        role: "assistant",
        model: "fake-claude",
        content: [],
        stop_reason: null,
        stop_sequence: null,
        usage: { input_tokens: 1, output_tokens: 1 },
      },
    }),
    buildServerSentEvent("content_block_start", { index: 0, content_block: { type: "text", text: "" } }),
    buildServerSentEvent("content_block_delta", { index: 0, delta: { type: "text_delta", text } }),
    buildServerSentEvent("content_block_stop", { index: 0 }),
    buildServerSentEvent("message_delta", {
      delta: { stop_reason: "end_turn", stop_sequence: null },
      usage: { output_tokens: 1 },
    }),
    buildServerSentEvent("message_stop", {}),
  ].join("");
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

/**
 * Claude API（AI Gateway 経由）の代わりに動く、ローカルのサーバー。実際の AI は呼ばない。
 * バックエンドの AI Gateway の URL をこのサーバーに向けて使う。
 */
export function createFakeClaudeServer(): { readonly server: Server } {
  const calls: RecordedClaudeCall[] = [];
  let isFailing = false;
  let coreness = DEFAULT_CORENESS;
  const server = createServer(async (request, response) => {
    try {
      const path = new URL(request.url ?? "/", "http://localhost").pathname;
      if (path === FAKE_CLAUDE_CONTROL_PATHS.failure && request.method === "POST") {
        isFailing = (JSON.parse(await readBody(request)) as { isFailing: boolean }).isFailing;
        return sendJson(response, 200, { isFailing });
      }
      if (path === FAKE_CLAUDE_CONTROL_PATHS.reset && request.method === "POST") {
        isFailing = false;
        coreness = DEFAULT_CORENESS;
        calls.length = 0;
        return sendJson(response, 200, {});
      }
      if (path === FAKE_CLAUDE_CONTROL_PATHS.coreness && request.method === "POST") {
        coreness = (JSON.parse(await readBody(request)) as { coreness: number }).coreness;
        return sendJson(response, 200, { coreness });
      }
      if (path === FAKE_CLAUDE_CONTROL_PATHS.calls) return sendJson(response, 200, { calls });
      if (path !== MESSAGES_PATH || request.method !== "POST")
        return sendJson(response, 404, { error: "unknown path" });
      const body = JSON.parse(await readBody(request)) as ClaudeRequestBody;
      const kind = detectKind(body.system);
      calls.push({ kind, model: body.model });
      if (isFailing) {
        return sendJson(response, FAILURE_STATUS, {
          type: "error",
          error: { type: "api_error", message: "テスト用の障害" },
        });
      }
      const input = JSON.parse(body.messages[0]?.content ?? "{}") as UserInput;
      response.writeHead(200, { "content-type": "text/event-stream" });
      response.end(buildMessageStream(JSON.stringify(buildOutput(kind, input, coreness))));
    } catch (error) {
      sendJson(response, 500, { error: String(error) });
    }
  });
  return { server };
}
