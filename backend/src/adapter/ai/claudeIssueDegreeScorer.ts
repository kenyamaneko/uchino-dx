import { z } from "zod";
import type { IssueDegreeScore } from "../../domain/issueDegree";
import type { IssueDegreeScorer, IssueScoringTarget } from "../../port/issueDegreeScorer";
import { CLAUDE_MODELS, type ClaudeClient, requestStructuredOutput } from "./claudeClient";
import { INPUT_HANDLING_INSTRUCTION } from "./prompts";

const MAX_OUTPUT_TOKENS = 4000;

const scoresSchema = z.object({
  issueScores: z.array(z.object({ targetId: z.string(), issueDegree: z.number() })),
});

const SYSTEM_PROMPT = `あなたは、中小企業のIT投資診断で、困りごとの度合いを採点するアシスタントです。
${INPUT_HANDLING_INSTRUCTION}

入力は、困りごとがあると回答された事業部門・間接部門の業務のID・名称・困りごとの記述です。
以下の基準に従い、記述に根拠のある最も高い困り度合いを業務ごとに採点してください。

- 1点: 作業に手間がかかる
- 2点: ミスや手戻り、遅れが発生している
- 3点: 品質、納期、顧客対応などに重大な支障がある

困りごとの記述から読み取れる範囲で採点する。困りごとの詳しい記述がない場合は1点にする。
記述にない事実を補わない。仕事の名前、担当者の数、回答の詳しさだけで困り度合いを高くしない。
入力のすべての業務についてissueScoresを1つずつ返す。targetIdには入力のIDをそのまま使い、issueDegreeは1から3の整数にする。`;

/** Claudeで、回答された困りごとの度合いを採点する。 */
export class ClaudeIssueDegreeScorer implements IssueDegreeScorer {
  constructor(private readonly client: ClaudeClient) {}

  async scoreIssueDegrees(targets: readonly IssueScoringTarget[]): Promise<IssueDegreeScore[]> {
    const output = await requestStructuredOutput(this.client, {
      model: CLAUDE_MODELS.haiku,
      system: SYSTEM_PROMPT,
      userContent: JSON.stringify({
        困りごとのある業務: targets.map((target) => ({
          ID: target.id,
          名称: target.name,
          困りごと: target.detail,
        })),
      }),
      schema: scoresSchema,
      maxTokens: MAX_OUTPUT_TOKENS,
    });
    return output.issueScores;
  }
}
