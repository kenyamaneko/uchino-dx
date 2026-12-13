import { createClaudeClient } from "../adapter/ai/claudeClient";

/** スタブが返す応答。 */
export type StubbedResponse =
  | { readonly kind: "message"; readonly text: string; readonly stopReason?: string; readonly refusalCategory?: string }
  | { readonly kind: "status"; readonly status: number }
  | { readonly kind: "networkError" };

/** スタブが受け取った、Claude API へのリクエスト。 */
export type RecordedRequest = {
  readonly url: string;
  readonly headers: Headers;
  readonly body: {
    readonly model: string;
    readonly stream: boolean;
    readonly system: string;
    readonly messages: readonly { readonly role: string; readonly content: string }[];
    readonly output_config?: { readonly effort?: string; readonly format?: unknown };
  };
};

export const TEST_GATEWAY_BASE_URL = "https://ai-gateway.test/anthropic";

function buildServerSentEvent(type: string, data: unknown): string {
  return `event: ${type}\ndata: ${JSON.stringify({ type, ...(data as object) })}\n\n`;
}

function buildMessageStream(text: string, stopReason: string, refusalCategory: string | undefined): string {
  return [
    buildServerSentEvent("message_start", {
      message: {
        id: "msg_test",
        type: "message",
        role: "assistant",
        model: "test-model",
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
      delta: {
        stop_reason: stopReason,
        stop_sequence: null,
        ...(refusalCategory === undefined
          ? {}
          : { stop_details: { type: "refusal", category: refusalCategory, explanation: null } }),
      },
      usage: { output_tokens: 1 },
    }),
    buildServerSentEvent("message_stop", {}),
  ].join("");
}

/**
 * 決めた応答を順に返し、受け取ったリクエストを記録する、Claude API の代わりの fetch。
 * 実際の AI は呼び出さない。
 */
export function createClaudeFetchStub(responses: readonly StubbedResponse[]) {
  const requests: RecordedRequest[] = [];
  let next = 0;
  const fetchWithStub: typeof fetch = async (input, init) => {
    const request = new Request(input, init);
    requests.push({ url: request.url, headers: request.headers, body: await request.json() });
    const response = responses[Math.min(next, responses.length - 1)];
    next += 1;
    if (response === undefined) throw new Error("スタブの応答が設定されていない");
    if (response.kind === "networkError") throw new TypeError("fetch failed");
    if (response.kind === "status") {
      return new Response(
        JSON.stringify({ type: "error", error: { type: "api_error", message: "テスト用のエラー" } }),
        {
          status: response.status,
          headers: { "content-type": "application/json" },
        },
      );
    }
    return new Response(
      buildMessageStream(response.text, response.stopReason ?? "end_turn", response.refusalCategory),
      {
        status: 200,
        headers: { "content-type": "text/event-stream" },
      },
    );
  };
  const client = createClaudeClient(
    { baseUrl: TEST_GATEWAY_BASE_URL, anthropicApiKey: "test-api-key", gatewayToken: "test-gateway-token" },
    { fetch: fetchWithStub, maxRetries: 0 },
  );
  return { client, requests };
}
