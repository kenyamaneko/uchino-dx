import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";
import { AiOutputInvalidError, AiUnavailableError } from "../../domain/errors";

/** AI Gateway 経由で Claude API を呼び出すための設定。 */
export type AiGatewayConfig = {
  /** AI Gateway の Anthropic 用のベース URL（`https://gateway.ai.cloudflare.com/v1/{アカウントID}/{ゲートウェイID}/anthropic`）。 */
  readonly baseUrl: string;
  readonly anthropicApiKey: string;
  readonly gatewayToken: string;
};

export const CLAUDE_MODELS = {
  haiku: "claude-haiku-4-5",
  sonnet: "claude-sonnet-5-5",
  sonnetFallback: "claude-sonnet-5",
} as const;

/** 呼び出すモデルの識別子の型。 */
export type ClaudeModel = (typeof CLAUDE_MODELS)[keyof typeof CLAUDE_MODELS];

/** Claude API のクライアント。 */
export type ClaudeClient = Anthropic;

/** クライアントの通信に関する指定。 */
export type ClaudeClientOptions = {
  /** 通信の実装。省略するとグローバルの fetch を使う。 */
  readonly fetch?: typeof fetch;
  /** 接続の失敗・429・5xx のときの再試行の回数。省略すると SDK の既定。 */
  readonly maxRetries?: number;
};

/** AI Gateway 経由の Claude API のクライアントを作る。 */
export function createClaudeClient(config: AiGatewayConfig, options: ClaudeClientOptions = {}): ClaudeClient {
  return new Anthropic({
    // SDK が API キーを送る Authorization: Bearer を AI Gateway は提供元の認証として扱わず、x-api-key を求めるため、API キーは x-api-key だけで送る。
    apiKey: null,
    baseURL: config.baseUrl,
    defaultHeaders: {
      "x-api-key": config.anthropicApiKey,
      "cf-aig-authorization": `Bearer ${config.gatewayToken}`,
      // ログを必ず残すため、ログの収集を有効にして送る。
      "cf-aig-collect-log": "true",
    },
    ...(options.fetch === undefined ? {} : { fetch: options.fetch }),
    ...(options.maxRetries === undefined ? {} : { maxRetries: options.maxRetries }),
  });
}

/** スキーマから出力の形式の指定を作る。 */
function createJsonSchemaFormat<T>(schema: z.ZodType<T>) {
  const { type, schema: jsonSchema } = zodOutputFormat(schema);
  return { type, schema: jsonSchema };
}

/** 構造化出力で1回呼び出すときの指定。 */
export type StructuredOutputRequest<T> = {
  readonly model: ClaudeModel;
  readonly system: string;
  readonly userContent: string;
  readonly schema: z.ZodType<T>;
  readonly maxTokens: number;
  /** 思考の深さ。Haiku 4.5 は指定できないため、Sonnet 5.5 のときだけ指定する。 */
  readonly effort?: "low" | "medium" | "high";
  /** 指定すると、下記の分類の拒否のときに、このモデルで1回だけやり直す。 */
  readonly fallbackModel?: ClaudeModel;
};

// モデルを替えて通るのは cyber と frontier_llm の分類の拒否だけで、それ以外は替えても拒否が続くため、この2分類だけやり直す。
const FALLBACK_REFUSAL_CATEGORIES: ReadonlySet<string> = new Set(["cyber", "frontier_llm"]);

const RETRYABLE_STATUS_THRESHOLD = 500;
const RATE_LIMIT_STATUS = 429;

function isUnavailable(error: unknown): boolean {
  if (error instanceof Anthropic.APIConnectionError) return true;
  return (
    error instanceof Anthropic.APIError &&
    error.status !== undefined &&
    (error.status === RATE_LIMIT_STATUS || error.status >= RETRYABLE_STATUS_THRESHOLD)
  );
}

async function sendStructuredRequestOnce<T>(
  client: ClaudeClient,
  request: StructuredOutputRequest<T>,
  model: ClaudeModel,
): Promise<Anthropic.Message> {
  try {
    return await client.messages
      .stream({
        model,
        max_tokens: request.maxTokens,
        system: request.system,
        messages: [{ role: "user", content: request.userContent }],
        output_config: {
          format: createJsonSchemaFormat(request.schema),
          ...(request.effort === undefined ? {} : { effort: request.effort }),
        },
      })
      .finalMessage();
  } catch (error) {
    if (isUnavailable(error)) throw new AiUnavailableError("Claude API を呼び出せない", { cause: error });
    throw error;
  }
}

/**
 * 構造化出力（JSON スキーマ）で Claude を1回呼び出し、スキーマに合う結果を返す。
 * 利用できないときは AiUnavailableError、出力が不正なときは AiOutputInvalidError になる。
 */
export async function requestStructuredOutput<T>(
  client: ClaudeClient,
  request: StructuredOutputRequest<T>,
): Promise<T> {
  let message = await sendStructuredRequestOnce(client, request, request.model);
  const category = message.stop_details?.category;
  if (
    message.stop_reason === "refusal" &&
    request.fallbackModel !== undefined &&
    category !== undefined &&
    category !== null &&
    FALLBACK_REFUSAL_CATEGORIES.has(category)
  ) {
    message = await sendStructuredRequestOnce(client, request, request.fallbackModel);
  }
  if (message.stop_reason === "refusal") {
    throw new AiOutputInvalidError(`AI が回答を拒否した: ${message.stop_details?.category ?? "分類なし"}`);
  }
  if (message.stop_reason === "max_tokens") {
    throw new AiOutputInvalidError("AI の出力が上限の長さで途中で終わった");
  }
  const text = message.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("");
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    // JSON の読み取りのエラー文は AI の回答の一部を含み、引用されたユーザーの入力がログに残ることがあるため、原因として持たせない。
    throw new AiOutputInvalidError("AI の出力が JSON ではない");
  }
  const parsed = request.schema.safeParse(json);
  if (!parsed.success) {
    throw new AiOutputInvalidError("AI の出力がスキーマに合わない", { cause: parsed.error });
  }
  return parsed.data;
}
