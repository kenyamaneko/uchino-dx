import { z } from "zod";
import type { IndirectTaskAnalysisDraft } from "../../domain/indirectTaskAnalysis";
import {
  CANDIDATE_PRODUCT_MAX_COUNT,
  type InvestmentProposalRequest,
  type InvestmentProposalTextDraft,
} from "../../domain/investmentProposal";
import type { InvestmentProposer } from "../../port/investmentProposer";
import { CLAUDE_MODELS, type ClaudeClient, requestStructuredOutput } from "./claudeClient";
import { describeTarget } from "./describeTarget";
import { PRODUCT_FIT_INSTRUCTION, productFitSchema } from "./productFitSchema";
import { INPUT_HANDLING_INSTRUCTION, PLAIN_LANGUAGE_INSTRUCTION } from "./prompts";

const MAX_OUTPUT_TOKENS = 32000;

const proposalSchema = z.object({
  targetProposals: z.array(
    z.object({
      targetId: z.string(),
      productFits: z.array(productFitSchema),
      implementationMethod: z.string(),
      candidateProductIds: z.array(z.string()),
      productConfirmation: z.string(),
      summary: z.string(),
      whatToDo: z.string(),
      reason: z.string(),
      benefit: z.string(),
    }),
  ),
  utilizationIdeas: z.array(
    z.object({
      productId: z.string(),
      processId: z.string(),
      idea: z.string(),
      confirmations: z.array(z.string()),
    }),
  ),
});

const SYSTEM_PROMPT = `あなたは、中小企業のIT投資診断で、IT導入の提案をまとめるアシスタントです。
${INPUT_HANDLING_INSTRUCTION}
${PLAIN_LANGUAGE_INSTRUCTION}

入力は、ビジネスの名前とビジネスモデル、お客様が自社を選ぶ理由（強み）、投資の対象の一覧、固有プロセスの製品候補、間接業務の読み取り結果、選んだ形態に当てはまる、提案の対象でない固有プロセスの一覧です。
投資の対象は、投資区分が「攻めの投資」（顧客に選ばれる強みを支える価値創出の固有プロセスを強化する）か「守りの投資」（人手のかかる省力化の業務の負荷を減らす）です。種類は固有プロセスか間接業務です。
間接業務の読み取り結果は、間接業務の問題の要約と、間接部門向けの製品の適合判定で、すでに確定している。

投資の対象ごとに、次の順で出力してください。

1. 製品の適合判定（productFits）
   - 固有プロセスの対象には「固有プロセスの製品候補」から、判定する製品を選ぶ。候補にない製品は判定しない。
   - 間接業務の対象は、間接業務の読み取り結果で判定済みのため、productFits を空の配列にする。

${PRODUCT_FIT_INSTRUCTION}

2. 提案
   - implementationMethod に、何をどう実現するか（既存システムの拡張・連携、パッケージの導入、データ化など）を一言で書く。
   - candidateProductIds に、提案する候補製品のIDを、おすすめの順に最大${CANDIDATE_PRODUCT_MAX_COUNT}件書く。適合を確認できた製品だけにする。間接業務の対象は、間接業務の読み取り結果の製品から選ぶ。確認できなければ空の配列にする。
   - productConfirmation に、候補製品をまとめた確認事項を1つの文章で書く（候補製品が無いときは空文字）。
   - summary に、提案の要点を「〜すること」の形の1文で書く。
   - whatToDo に何をすべきか、reason にその理由、benefit にメリットを書く。攻めの投資の理由は、強みと、入力のコア度が示す、その業務が強みを生んでいる度合いに結び付ける。守りの投資の理由は、困りごとと、入力のシステム未導入分の専任換算人数が示す、システムで行えていない人手の量に結び付ける。これらの言葉は出力に書かず、平易な言葉で言い換える。
   - 回答にない事実を書かない。製品を提案できないときは、その理由を reason に書く。

最後に、導入後の活用案（utilizationIdeas）を出力してください。
- 提案した製品（固有プロセスの対象と間接業務の対象のどちらの提案でもよい）の機能を、提案の対象でない固有プロセスにも使えて、会社の強みや目標と結び付くときだけ、活用方法（idea）と事前に確認する点（confirmations）を書く。
- productId は提案した製品のID、processId は提案の対象でない固有プロセスのIDにする。結び付かないときは出さない。

出力のIDは、入力のIDをそのまま使う。入力のすべての対象について、targetProposals を1つずつ出す。`;

/** Claude Sonnet 5.5 で、固有プロセスの製品の適合・提案文・導入後の活用案を生成する。 */
export class ClaudeInvestmentProposer implements InvestmentProposer {
  constructor(private readonly client: ClaudeClient) {}

  async proposeInvestments(
    request: InvestmentProposalRequest,
    indirectTaskAnalyses: readonly IndirectTaskAnalysisDraft[],
  ): Promise<InvestmentProposalTextDraft> {
    return requestStructuredOutput(this.client, {
      model: CLAUDE_MODELS.sonnet,
      system: SYSTEM_PROMPT,
      userContent: JSON.stringify({
        ビジネス: request.businessName,
        ビジネスモデル: request.businessModelName,
        強み: request.strengths,
        投資の対象: request.targets.map(describeTarget),
        固有プロセスの製品候補: request.businessProducts.map((product) => ({
          製品ID: product.productId,
          製品名: product.name,
          対応領域: product.capabilitySummary,
          根拠URL: product.evidenceUrls,
        })),
        間接業務の読み取り結果: indirectTaskAnalyses.map((analysis) => ({
          ID: analysis.targetId,
          問題の要約: analysis.problemSummary,
          製品の適合判定: analysis.productFits,
        })),
        提案の対象でない固有プロセス: request.nonProposalTargetProcesses.map((process) => ({
          ID: process.id,
          名称: process.name,
        })),
      }),
      schema: proposalSchema,
      maxTokens: MAX_OUTPUT_TOKENS,
      effort: "medium",
      fallbackModel: CLAUDE_MODELS.sonnetFallback,
    });
  }
}
