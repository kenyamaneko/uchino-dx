const REQUEST_KINDS = ["questions", "scores", "analyses", "targetProposals", "links"] as const;
const DUMMY_TEXT = "テスト用の文章";

/** AI への要求の種類。出力のスキーマの最上位の項目名で表す。 */
export type ClaudeRequestKind = (typeof REQUEST_KINDS)[number];

/** AI への要求の本文のうち、モックが読む項目。 */
export type ClaudeRequestBody = {
  readonly output_config: { readonly format: { readonly schema: { readonly properties: object } } };
  readonly messages: readonly { readonly content: string }[];
};

/** 製品の適合の判定 1 件のうち、ケースが指定する項目。 */
export type ProductFitAnswer = {
  readonly productId: string;
  readonly fit: "fits" | "partially_fits" | "does_not_fit";
  readonly evidenceUrls: readonly string[];
};

/** 提案 1 件のうち、ケースが指定する項目。 */
export type TargetProposalAnswer = {
  readonly summary?: string;
  readonly whatToDo?: string;
  readonly implementationMethod?: string;
  readonly reason?: string;
  readonly benefit?: string;
  readonly productFits?: readonly ProductFitAnswer[];
  readonly candidateProductIds?: readonly string[];
  readonly productConfirmation?: string;
};

/** 活用案 1 件。 */
export type UtilizationIdeaAnswer = {
  readonly productId: string;
  readonly processId: string;
  readonly idea: string;
  readonly confirmations: readonly string[];
};

/** プロセスのつながり 1 本。 */
export type ProcessLinkAnswer = { readonly fromProcessId: string; readonly toProcessId: string };

/** 回答の内容の指定。対象ごとの内容は、対象の ID から決める。指定の無い項目は、基本の内容にする。 */
export type ClaudeAnswerRules = {
  readonly strengthNumbers?: readonly number[] | undefined;
  readonly question?: (processId: string) => { readonly question: string; readonly answerExample: string } | undefined;
  readonly coreness: (processId: string) => number;
  readonly analysis?: (
    targetId: string,
  ) => { readonly problemSummary?: string; readonly productFits?: readonly ProductFitAnswer[] | undefined } | undefined;
  readonly targetProposal?: (targetId: string) =>
    | (Omit<TargetProposalAnswer, "productFits" | "candidateProductIds"> & {
        readonly productFits?: readonly ProductFitAnswer[] | undefined;
        readonly candidateProductIds?: readonly string[] | undefined;
      })
    | undefined;
  readonly utilizationIdeas?: readonly UtilizationIdeaAnswer[] | undefined;
  readonly links?: readonly ProcessLinkAnswer[] | undefined;
};

type Target = { readonly ID: string };
type PromptContent = {
  readonly 固有プロセス?: readonly Target[];
  readonly 強み?: readonly { readonly 番号: number }[];
  readonly 間接業務の対象?: readonly Target[];
  readonly 投資の対象?: readonly Target[];
};

function listIds(targets: readonly Target[] | undefined): string[] {
  if (targets === undefined) throw new Error("要求の内容に、対象の一覧が無い");
  return targets.map((target) => target.ID);
}

function listStrengthNumbers(content: PromptContent): number[] {
  if (content.強み === undefined) throw new Error("要求の内容に、強みの一覧が無い");
  return content.強み.map((strength) => strength.番号);
}

function completeProductFit(fit: ProductFitAnswer) {
  return { capabilities: DUMMY_TEXT, requiredSetup: DUMMY_TEXT, missingRequirements: [], confirmations: [], ...fit };
}

const ANSWER_BUILDERS: Record<ClaudeRequestKind, (content: PromptContent, rules: ClaudeAnswerRules) => object> = {
  questions: (content, rules) => ({
    questions: listIds(content.固有プロセス).flatMap((processId) =>
      (rules.strengthNumbers ?? listStrengthNumbers(content)).map((strengthNumber) => ({
        processId,
        strengthNumber,
        question: DUMMY_TEXT,
        answerExample: DUMMY_TEXT,
        ...rules.question?.(processId),
      })),
    ),
  }),
  scores: (content, rules) => ({
    scores: listIds(content.固有プロセス).map((processId) => ({ processId, coreness: rules.coreness(processId) })),
  }),
  analyses: (content, rules) => ({
    analyses: listIds(content.間接業務の対象).map((targetId) => {
      const specified = rules.analysis?.(targetId);
      return {
        targetId,
        problemSummary: specified?.problemSummary ?? DUMMY_TEXT,
        productFits: (specified?.productFits ?? []).map(completeProductFit),
      };
    }),
  }),
  targetProposals: (content, rules) => ({
    targetProposals: listIds(content.投資の対象).map((targetId) => {
      const specified = rules.targetProposal?.(targetId);
      return {
        targetId,
        implementationMethod: specified?.implementationMethod ?? DUMMY_TEXT,
        candidateProductIds: specified?.candidateProductIds ?? [],
        productConfirmation: specified?.productConfirmation ?? DUMMY_TEXT,
        summary: specified?.summary ?? DUMMY_TEXT,
        whatToDo: specified?.whatToDo ?? DUMMY_TEXT,
        reason: specified?.reason ?? DUMMY_TEXT,
        benefit: specified?.benefit ?? DUMMY_TEXT,
        productFits: (specified?.productFits ?? []).map(completeProductFit),
      };
    }),
    utilizationIdeas: rules.utilizationIdeas ?? [],
  }),
  links: (_content, rules) => ({ links: rules.links ?? [] }),
};

/** 要求が求めている回答の種類を読む。 */
export function detectClaudeRequestKind(body: ClaudeRequestBody): ClaudeRequestKind {
  const { properties } = body.output_config.format.schema;
  const kind = REQUEST_KINDS.find((candidate) => candidate in properties);
  if (kind === undefined) throw new Error(`モックが知らない出力のスキーマ: ${Object.keys(properties).join(", ")}`);
  return kind;
}

/**
 * 要求に対する回答の本文を、JSON の文字列で作る。
 * @param content 要求が AI に渡した対象の JSON の文字列。
 */
export function buildClaudeAnswerText(kind: ClaudeRequestKind, content: string, rules: ClaudeAnswerRules): string {
  return JSON.stringify(ANSWER_BUILDERS[kind](JSON.parse(content) as PromptContent, rules));
}

function buildServerSentEvent(type: string, data: object): string {
  return `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
}

/** 回答の本文を返す、Claude API のストリーミングの応答の本文を作る。 */
export function buildClaudeMessageStream(text: string): string {
  return [
    buildServerSentEvent("message_start", {
      message: {
        id: "msg_test",
        type: "message",
        role: "assistant",
        model: "claude-haiku-4-5",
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

/** Claude API が利用できないときの応答。 */
export const CLAUDE_OVERLOADED_RESPONSE = {
  status: 529,
  body: { type: "error", error: { type: "overloaded_error", message: "Overloaded" } },
} as const;
