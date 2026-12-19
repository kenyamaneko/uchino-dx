import { describe, expect } from "vitest";
import { AiUnavailableError } from "../../domain/errors";
import { createClaudeFetchStub } from "../../test/claudeFetchStub";
import { defineCase } from "../../test/defineCase";
import {
  createProposalRequest,
  INDIRECT_TASK_ID,
  indirectProduct,
  indirectTarget,
  OFFENSE_INVESTMENT_PROCESS_ID,
  offenseInvestmentTarget,
} from "../../test/proposalFixtures";
import { createTestId } from "../../test/testId";
import { ClaudeIndirectTaskAnalyzer } from "./claudeIndirectTaskAnalyzer";
import { ClaudeInvestmentProposer } from "./claudeInvestmentProposer";
import { ClaudeQuestionGenerator } from "./claudeQuestionGenerator";

const PROCESS_ID = createTestId(1);
const QUESTION = "接客のプロセスで、どんな工夫をしていますか";
const ANSWER_EXAMPLE = "毎朝確認する";
const request = {
  businessName: "小売店",
  businessModelName: "モノ仕入販売型",
  strengths: ["対応が早い"],
  processes: [{ id: PROCESS_ID, name: "接客する" }],
};
const validOutput = JSON.stringify({
  questions: [{ processId: PROCESS_ID, strengthNumber: 1, question: QUESTION, answerExample: ANSWER_EXAMPLE }],
});
const GENERATE_QUESTIONS_WHEN =
  "質問生成を、ビジネス『小売店』、ビジネスモデル『モノ仕入販売型』、強み『対応が早い』、固有プロセス『接客する』を指定して呼び出す";
const AI_RETURNS_QUESTION = `AI が、固有プロセス『接客する』の、強み『対応が早い』への質問『${QUESTION}』と回答例『${ANSWER_EXAMPLE}』を返すとき`;
const QUESTION_OF_SERVICE_PROCESS = `質問は、固有プロセス『接客する』の、入力した強み『対応が早い』への質問『${QUESTION}』と回答例『${ANSWER_EXAMPLE}』の 1 件になる`;
const EXPECTED_DRAFT = { processId: PROCESS_ID, strengthIndex: 0, question: QUESTION, answerExample: ANSWER_EXAMPLE };

describe("[外部連携:Claude API]AI Gateway 経由の呼び出し", () => {
  async function runWithValidOutput() {
    const { client, requests } = createClaudeFetchStub([{ kind: "message", text: validOutput }]);
    const drafts = await new ClaudeQuestionGenerator(client).generateQuestions(request);
    return { drafts, requests };
  }

  const rows: {
    given: string;
    result: string;
    check: (result: Awaited<ReturnType<typeof runWithValidOutput>>) => void;
  }[] = [
    {
      given: AI_RETURNS_QUESTION,
      result: QUESTION_OF_SERVICE_PROCESS,
      check: ({ drafts }) => expect(drafts).toEqual([EXPECTED_DRAFT]),
    },
    {
      given: "AI Gateway の URL が『https://ai-gateway.test/anthropic』に設定されているとき",
      result: "リクエストの宛先は『https://ai-gateway.test/anthropic/v1/messages』になる",
      check: ({ requests }) => expect(requests[0]?.url).toBe("https://ai-gateway.test/anthropic/v1/messages"),
    },
    {
      given: "API キーが『test-api-key』に設定されているとき",
      result: "リクエストのヘッダー『x-api-key』は『test-api-key』になる",
      check: ({ requests }) => expect(requests[0]?.headers.get("x-api-key")).toBe("test-api-key"),
    },
    {
      given: "ゲートウェイのトークンが『test-gateway-token』に設定されているとき",
      result: "リクエストのヘッダー『cf-aig-authorization』は『Bearer test-gateway-token』になる",
      check: ({ requests }) =>
        expect(requests[0]?.headers.get("cf-aig-authorization")).toBe("Bearer test-gateway-token"),
    },
  ];
  for (const row of rows) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: "正常系",
        steps: [{ Given: row.given, When: [GENERATE_QUESTIONS_WHEN], Then: row.result }],
      },
      async () => {
        row.check(await runWithValidOutput());
      },
    );
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [GENERATE_QUESTIONS_WHEN],
          Then: "リクエストのヘッダー『cf-aig-collect-log』は『true』になる",
        },
      ],
    },
    async () => {
      const { requests } = await runWithValidOutput();

      expect(requests[0]?.headers.get("cf-aig-collect-log")).toBe("true");
    },
  );
});

describe("[外部連携:Claude API]AI の出力のバリデーション", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗", "回復確認"],
      steps: [
        {
          Given: "AI が回答を拒否したとき",
          When: [GENERATE_QUESTIONS_WHEN],
          Then: "回答の拒否を原因とする、AI の出力が不正であることを示すエラーになる",
        },
        {
          Given: AI_RETURNS_QUESTION,
          When: [GENERATE_QUESTIONS_WHEN],
          Then: QUESTION_OF_SERVICE_PROCESS,
        },
      ],
    },
    async () => {
      const { client } = createClaudeFetchStub([
        { kind: "message", text: "", stopReason: "refusal" },
        { kind: "message", text: validOutput },
      ]);
      const generator = new ClaudeQuestionGenerator(client);

      await expect(generator.generateQuestions(request)).rejects.toMatchObject({
        name: "AiOutputInvalidError",
        message: "AI が回答を拒否した: 分類なし",
      });

      await expect(generator.generateQuestions(request)).resolves.toEqual([EXPECTED_DRAFT]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: "AI の出力が、上限の長さに達して途中で終わったとき",
          When: [GENERATE_QUESTIONS_WHEN],
          Then: "出力が途中で終わったことを原因とする、AI の出力が不正であることを示すエラーになる",
        },
      ],
    },
    async () => {
      const { client } = createClaudeFetchStub([
        { kind: "message", text: validOutput.slice(0, 20), stopReason: "max_tokens" },
      ]);

      await expect(new ClaudeQuestionGenerator(client).generateQuestions(request)).rejects.toMatchObject({
        name: "AiOutputInvalidError",
        message: "AI の出力が上限の長さで途中で終わった",
      });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: "AI の出力が、文『質問はこちらです』で、JSON ではないとき",
          When: [GENERATE_QUESTIONS_WHEN],
          Then: "出力が JSON ではないことを原因とする、AI の出力が不正であることを示すエラーになる",
        },
      ],
    },
    async () => {
      const { client } = createClaudeFetchStub([{ kind: "message", text: "質問はこちらです" }]);

      await expect(new ClaudeQuestionGenerator(client).generateQuestions(request)).rejects.toMatchObject({
        name: "AiOutputInvalidError",
        message: "AI の出力が JSON ではない",
      });
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: "AI の出力が、JSON だが、質問の文と回答例を持たないとき",
          When: [GENERATE_QUESTIONS_WHEN],
          Then: "出力が決められた項目を満たさないことを原因とする、AI の出力が不正であることを示すエラーになる",
        },
      ],
    },
    async () => {
      const { client } = createClaudeFetchStub([
        { kind: "message", text: JSON.stringify({ questions: [{ processId: PROCESS_ID }] }) },
      ]);

      await expect(new ClaudeQuestionGenerator(client).generateQuestions(request)).rejects.toMatchObject({
        name: "AiOutputInvalidError",
        message: "AI の出力がスキーマに合わない",
      });
    },
  );
});

describe("[外部連携:Claude API]AI Gateway の失敗応答の扱い", () => {
  const unavailableRows = [
    { given: "AI Gateway がステータス 429 を返すとき", response: { kind: "status", status: 429 } },
    { given: "AI Gateway がステータス 503 を返すとき", response: { kind: "status", status: 503 } },
    { given: "AI Gateway に接続できないとき", response: { kind: "networkError" } },
  ] as const;
  for (const row of unavailableRows) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: "異常系",
        観点: ["外部依存の失敗"],
        steps: [{ Given: row.given, When: [GENERATE_QUESTIONS_WHEN], Then: "AI が利用できないことを示すエラーになる" }],
      },
      async () => {
        const { client } = createClaudeFetchStub([row.response]);

        await expect(new ClaudeQuestionGenerator(client).generateQuestions(request)).rejects.toThrow(
          AiUnavailableError,
        );
      },
    );
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: "API キーが誤っていて、AI Gateway がステータス 401 を返すとき",
          When: [GENERATE_QUESTIONS_WHEN],
          Then: "ステータス 401 を示すエラーになる",
        },
      ],
    },
    async () => {
      const { client } = createClaudeFetchStub([{ kind: "status", status: 401 }]);

      await expect(new ClaudeQuestionGenerator(client).generateQuestions(request)).rejects.toMatchObject({
        status: 401,
      });
    },
  );
});

describe("[外部連携:Claude API]Sonnet 5.5 が回答を拒否したときのやり直し", () => {
  const proposalOutput = JSON.stringify({
    targetProposals: [
      {
        targetId: OFFENSE_INVESTMENT_PROCESS_ID,
        productFits: [],
        implementationMethod: "パッケージの導入",
        candidateProductIds: [],
        productConfirmation: "",
        summary: "導入すること",
        whatToDo: "導入する",
        reason: "強みを支える",
        benefit: "時間が減る",
      },
    ],
    utilizationIdeas: [],
  });
  const proposalRequest = createProposalRequest({ targets: [offenseInvestmentTarget] });
  const PROPOSE_WHEN = "提案の生成を、攻めの投資の対象『接客する』を指定して呼び出す";
  const CYBER_THEN_VALID =
    "Sonnet 5.5 が分類『cyber』で回答を拒否し、Sonnet 5 が攻めの投資の対象『接客する』の提案を返すとき";
  const FRONTIER_LLM_THEN_VALID =
    "Sonnet 5.5 が分類『frontier_llm』で回答を拒否し、Sonnet 5 が攻めの投資の対象『接客する』の提案を返すとき";
  const CYBER_REFUSAL = "Sonnet 5.5 が分類『cyber』で回答を拒否するとき";
  const FRONTIER_LLM_REFUSAL = "Sonnet 5.5 が分類『frontier_llm』で回答を拒否するとき";
  const BIO_REFUSAL = "Sonnet 5.5 が分類『bio』で回答を拒否するとき";
  const BOTH_CYBER_REFUSAL = "Sonnet 5.5 も Sonnet 5 も、分類『cyber』で回答を拒否するとき";

  async function runRefusals(refusals: readonly ("bio" | "cyber" | "frontier_llm")[]) {
    const { client, requests } = createClaudeFetchStub([
      ...refusals.map((refusalCategory) => ({
        kind: "message" as const,
        text: "",
        stopReason: "refusal",
        refusalCategory,
      })),
      { kind: "message", text: proposalOutput },
    ]);
    const failure = new ClaudeInvestmentProposer(client).proposeInvestments(proposalRequest, []);
    return { failure, requests };
  }

  const retriedRows = [
    { given: CYBER_THEN_VALID, refusals: ["cyber"] },
    { given: FRONTIER_LLM_THEN_VALID, refusals: ["frontier_llm"] },
  ] as const;
  for (const row of retriedRows) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: "異常系",
        観点: ["外部依存の失敗"],
        steps: [{ Given: row.given, When: [PROPOSE_WHEN], Then: "提案は、攻めの投資の対象『接客する』の 1 件になる" }],
      },
      async () => {
        const { failure } = await runRefusals(row.refusals);

        expect((await failure).targetProposals).toMatchObject([{ targetId: OFFENSE_INVESTMENT_PROCESS_ID }]);
      },
    );
  }

  const sonnetRequestRows = [
    { given: CYBER_REFUSAL, refusals: ["cyber"] },
    { given: FRONTIER_LLM_REFUSAL, refusals: ["frontier_llm"] },
    { given: BOTH_CYBER_REFUSAL, refusals: ["cyber", "cyber"] },
  ] as const;
  for (const row of sonnetRequestRows) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: "異常系",
        観点: ["外部依存の失敗"],
        steps: [
          { Given: row.given, When: [PROPOSE_WHEN], Then: "リクエストは、Sonnet 5.5、Sonnet 5 の順の 2 回になる" },
        ],
      },
      async () => {
        const { failure, requests } = await runRefusals(row.refusals);
        await failure.catch(() => undefined);

        expect(requests.map((sent) => sent.body.model)).toEqual(["claude-sonnet-5-5", "claude-sonnet-5"]);
      },
    );
  }

  const refusalRows = [
    { given: BIO_REFUSAL, refusals: ["bio"], message: "AI が回答を拒否した: bio" },
    { given: BOTH_CYBER_REFUSAL, refusals: ["cyber", "cyber"], message: "AI が回答を拒否した: cyber" },
  ] as const;
  for (const row of refusalRows) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: "異常系",
        観点: ["外部依存の失敗"],
        steps: [
          {
            Given: row.given,
            When: [PROPOSE_WHEN],
            Then: "回答の拒否を原因とする、AI の出力が不正であることを示すエラーになる",
          },
        ],
      },
      async () => {
        const { failure } = await runRefusals(row.refusals);

        await expect(failure).rejects.toMatchObject({ name: "AiOutputInvalidError", message: row.message });
      },
    );
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: BIO_REFUSAL,
          When: [PROPOSE_WHEN],
          Then: "リクエストは、Sonnet 5.5 への 1 回だけになる",
        },
      ],
    },
    async () => {
      const { failure, requests } = await runRefusals(["bio"]);
      await failure.catch(() => undefined);

      expect(requests.map((sent) => sent.body.model)).toEqual(["claude-sonnet-5-5"]);
    },
  );

  const ANALYZE_GIVEN =
    "Sonnet 5.5 が分類『cyber』で回答を拒否し、Sonnet 5 が間接業務『経費精算』の困りごとの要約『紙の申請が滞る』を返すとき";
  const ANALYZE_WHEN =
    "間接業務の読み取りを、ビジネス『小売店』、ビジネスモデル『モノ仕入販売型』、守りの投資の対象の間接業務『経費精算』、間接部門向け製品『経費精算クラウド』を指定して呼び出す";

  async function runAnalysisRefusal() {
    const { client, requests } = createClaudeFetchStub([
      { kind: "message", text: "", stopReason: "refusal", refusalCategory: "cyber" },
      {
        kind: "message",
        text: JSON.stringify({
          analyses: [{ targetId: INDIRECT_TASK_ID, problemSummary: "紙の申請が滞る", productFits: [] }],
        }),
      },
    ]);
    const analyses = await new ClaudeIndirectTaskAnalyzer(client).analyzeIndirectTasks({
      businessName: "小売店",
      businessModelName: "モノ仕入販売型",
      targets: [indirectTarget],
      indirectProducts: [indirectProduct],
    });
    return { analyses, requests };
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: CYBER_REFUSAL,
          When: [ANALYZE_WHEN],
          Then: "リクエストは、Sonnet 5.5、Sonnet 5 の順の 2 回になる",
        },
      ],
    },
    async () => {
      const { requests } = await runAnalysisRefusal();

      expect(requests.map((sent) => sent.body.model)).toEqual(["claude-sonnet-5-5", "claude-sonnet-5"]);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: ANALYZE_GIVEN,
          When: [ANALYZE_WHEN],
          Then: "間接業務『経費精算』の困りごとの要約は『紙の申請が滞る』になる",
        },
      ],
    },
    async () => {
      const { analyses } = await runAnalysisRefusal();

      expect(analyses[0]?.problemSummary).toBe("紙の申請が滞る");
    },
  );
});
