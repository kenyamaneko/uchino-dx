import { z } from "zod";
import type { IndirectTaskAnalysisDraft, IndirectTaskAnalysisRequest } from "../../domain/indirectTaskAnalysis";
import type { IndirectTaskAnalyzer } from "../../port/indirectTaskAnalyzer";
import { CLAUDE_MODELS, type ClaudeClient, requestStructuredOutput } from "./claudeClient";
import { describeTarget } from "./describeTarget";
import { PRODUCT_FIT_INSTRUCTION, productFitSchema } from "./productFitSchema";
import { INPUT_HANDLING_INSTRUCTION, PLAIN_LANGUAGE_INSTRUCTION } from "./prompts";

const MAX_OUTPUT_TOKENS = 24000;

const analysisSchema = z.object({
  analyses: z.array(
    z.object({
      targetId: z.string(),
      problemSummary: z.string(),
      productFits: z.array(productFitSchema),
    }),
  ),
});

const SYSTEM_PROMPT = `あなたは、中小企業のIT投資診断で、間接業務の困りごとを読み取り、間接部門向けの製品を提案するアシスタントです。
${INPUT_HANDLING_INSTRUCTION}
${PLAIN_LANGUAGE_INSTRUCTION}

入力は、ビジネスの名前とビジネスモデル、守りの投資の対象にする間接業務の一覧、間接部門向けの製品候補です。

間接業務の対象ごとに、次の順で出力してください。

1. 困りごとの記述から、解決すべき問題を読み取り、問題の要約を problemSummary に書く。回答にない事実を書かない。
2. 「間接部門向けの製品候補」から、その問題の解決に使えそうな製品を選び、製品の適合判定（productFits）を出す。候補にない製品は判定しない。

${PRODUCT_FIT_INSTRUCTION}

出力のIDは、入力のIDをそのまま使う。入力のすべての間接業務について、analyses を1つずつ出す。`;

/** Claude Sonnet 5.5 で、間接業務の問題の読み取りと、間接部門向けの製品の提案をする。 */
export class ClaudeIndirectTaskAnalyzer implements IndirectTaskAnalyzer {
  constructor(private readonly client: ClaudeClient) {}

  async analyzeIndirectTasks(request: IndirectTaskAnalysisRequest): Promise<IndirectTaskAnalysisDraft[]> {
    const output = await requestStructuredOutput(this.client, {
      model: CLAUDE_MODELS.sonnet,
      system: SYSTEM_PROMPT,
      userContent: JSON.stringify({
        ビジネス: request.businessName,
        ビジネスモデル: request.businessModelName,
        間接業務の対象: request.targets.map(describeTarget),
        間接部門向けの製品候補: request.indirectProducts.map((product) => ({
          製品ID: product.productId,
          製品名: product.name,
          市場分類: product.indirectProductCategoryName,
          対応領域: product.capabilitySummary,
          根拠URL: product.evidenceUrl,
        })),
      }),
      schema: analysisSchema,
      maxTokens: MAX_OUTPUT_TOKENS,
      effort: "medium",
      fallbackModel: CLAUDE_MODELS.sonnetFallback,
    });
    return output.analyses;
  }
}
