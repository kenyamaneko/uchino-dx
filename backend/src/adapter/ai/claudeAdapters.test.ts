import { describe, expect } from "vitest";
import { createSystemization } from "../../test/answerFixtures";
import { createClaudeFetchStub } from "../../test/claudeFetchStub";
import { defineCase } from "../../test/defineCase";
import {
  businessProduct,
  createProposalRequest,
  INDIRECT_PRODUCT_ID,
  INDIRECT_TASK_ID,
  indirectProduct,
  indirectTarget,
  OFFENSE_INVESTMENT_PROCESS_ID,
  offenseInvestmentTarget,
} from "../../test/proposalFixtures";
import { createTestId } from "../../test/testId";
import { ClaudeCorenessScorer } from "./claudeCorenessScorer";
import { ClaudeIndirectTaskAnalyzer } from "./claudeIndirectTaskAnalyzer";
import { ClaudeInvestmentProposer } from "./claudeInvestmentProposer";
import { ClaudeProcessLinkReader } from "./claudeProcessLinkReader";
import { ClaudeQuestionGenerator } from "./claudeQuestionGenerator";

const PROCESS_A = createTestId(1);
const PROCESS_B = createTestId(2);
const answers = [
  {
    strength: "対応が早い",
    question: "接客のプロセスで、どんな工夫をしていますか",
    answer: { kind: "text", text: "毎朝確認する" },
  },
] as const;

describe("[外部連携:Claude API]質問生成の AI 呼び出し", () => {
  const WHEN =
    "質問生成を、ビジネス『小売店』、ビジネスモデル『モノ仕入販売型』、強み『対応が早い』『品質が高い』、固有プロセス『接客する』を指定して呼び出す";
  const strengths = ["対応が早い", "品質が高い"];

  async function runQuestionGenerator() {
    const output = {
      questions: [{ processId: PROCESS_A, strengthNumber: 2, question: "質問", answerExample: "例" }],
    };
    const { client, requests } = createClaudeFetchStub([{ kind: "message", text: JSON.stringify(output) }]);
    const drafts = await new ClaudeQuestionGenerator(client).generateQuestions({
      businessName: "小売店",
      businessModelName: "モノ仕入販売型",
      strengths,
      processes: [{ id: PROCESS_A, name: "接客する" }],
    });
    return { drafts, requests };
  }

  const rows: {
    given?: string;
    result: string;
    check: (result: Awaited<ReturnType<typeof runQuestionGenerator>>) => void;
  }[] = [
    {
      result: "Haiku 4.5 に、リクエストされる",
      check: ({ requests }) => expect(requests[0]?.body.model).toBe("claude-haiku-4-5"),
    },
    {
      result: "思考の深さは指定されない",
      check: ({ requests }) => expect(requests[0]?.body.output_config?.effort).toBeUndefined(),
    },
    {
      given: "AI が、固有プロセス『接客する』について、強み『品質が高い』への質問を返すとき",
      result: "質問の強みは『品質が高い』になる",
      check: ({ drafts }) => expect(strengths[drafts[0]?.strengthIndex ?? -1]).toBe("品質が高い"),
    },
  ];
  for (const row of rows) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: "正常系",
        steps: [{ Given: row.given, When: [WHEN], Then: row.result }],
      },
      async () => {
        row.check(await runQuestionGenerator());
      },
    );
  }
});

describe("[外部連携:Claude API]コア度の採点の AI 呼び出し", () => {
  const WHEN =
    "コア度の採点を、強み『対応が早い』と、質問『接客のプロセスで、どんな工夫をしていますか』に『毎朝確認する』と答えた固有プロセス『接客する』の回答を指定して呼び出す";

  async function runCorenessScorer() {
    const output = { scores: [{ processId: PROCESS_A, coreness: 2 }] };
    const { client, requests } = createClaudeFetchStub([{ kind: "message", text: JSON.stringify(output) }]);
    const scores = await new ClaudeCorenessScorer(client).scoreCoreness({
      strengths: ["対応が早い"],
      processes: [{ processId: PROCESS_A, processName: "接客する", answers }],
    });
    return { scores, requests };
  }

  const rows: {
    given?: string;
    result: string;
    check: (result: Awaited<ReturnType<typeof runCorenessScorer>>) => void;
  }[] = [
    {
      result: "Haiku 4.5 に、リクエストされる",
      check: ({ requests }) => expect(requests[0]?.body.model).toBe("claude-haiku-4-5"),
    },
    {
      result: "思考の深さは指定されない",
      check: ({ requests }) => expect(requests[0]?.body.output_config?.effort).toBeUndefined(),
    },
    {
      given: "AI が、固有プロセス『接客する』のコア度を 2 点と返すとき",
      result: "固有プロセス『接客する』のコア度は 2 点になる",
      check: ({ scores }) => expect(scores).toEqual([{ processId: PROCESS_A, coreness: 2 }]),
    },
  ];
  for (const row of rows) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: "正常系",
        steps: [{ Given: row.given, When: [WHEN], Then: row.result }],
      },
      async () => {
        row.check(await runCorenessScorer());
      },
    );
  }
});

describe("[外部連携:Claude API]コア度の採点の AI 呼び出しの並び", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "AI が、固有プロセス『梱包する』、固有プロセス『接客する』の順に、どちらもコア度 2 点と返すとき",
          When: [
            "コア度の採点を、強み『対応が早い』と、固有プロセス『接客する』、固有プロセス『梱包する』の回答を指定して呼び出す",
          ],
          Then: "採点結果は、固有プロセス『梱包する』、固有プロセス『接客する』の順になる",
        },
      ],
    },
    async () => {
      const output = {
        scores: [
          { processId: PROCESS_B, coreness: 2 },
          { processId: PROCESS_A, coreness: 2 },
        ],
      };
      const { client } = createClaudeFetchStub([{ kind: "message", text: JSON.stringify(output) }]);

      const scores = await new ClaudeCorenessScorer(client).scoreCoreness({
        strengths: ["対応が早い"],
        processes: [
          { processId: PROCESS_A, processName: "接客する", answers },
          { processId: PROCESS_B, processName: "梱包する", answers },
        ],
      });

      expect(scores.map((score) => score.processId)).toEqual([PROCESS_B, PROCESS_A]);
    },
  );
});

describe("[外部連携:Claude API]プロセスのつながりの AI 呼び出し", () => {
  const WHEN =
    "プロセスのつながりの読み取りを、質問『接客のプロセスで、どんな工夫をしていますか』に『毎朝確認する』と答えた価値創出の固有プロセス『接客する』の回答と、回答のない省力化の固有プロセス『経理処理をする』を指定して呼び出す";

  async function runProcessLinkReader() {
    const output = { links: [{ fromProcessId: PROCESS_A, toProcessId: PROCESS_B }] };
    const { client, requests } = createClaudeFetchStub([{ kind: "message", text: JSON.stringify(output) }]);
    const links = await new ClaudeProcessLinkReader(client).readProcessLinks({
      processes: [
        { processId: PROCESS_A, processName: "接客する", answers, systemization: createSystemization() },
        {
          processId: PROCESS_B,
          processName: "経理処理をする",
          answers: undefined,
          systemization: createSystemization(),
        },
      ],
    });
    return { links, requests, sent: JSON.stringify(requests[0]?.body.messages) };
  }

  const rows: {
    given?: string;
    result: string;
    check: (result: Awaited<ReturnType<typeof runProcessLinkReader>>) => void;
  }[] = [
    {
      result: "Haiku 4.5 に、リクエストされる",
      check: ({ requests }) => expect(requests[0]?.body.model).toBe("claude-haiku-4-5"),
    },
    {
      given: "AI が、起点が固有プロセス『接客する』、終点が固有プロセス『経理処理をする』のつながりを 1 組返すとき",
      result: "つながりは、起点が『接客する』、終点が『経理処理をする』の 1 組になる",
      check: ({ links }) => expect(links).toEqual([{ fromProcessId: PROCESS_A, toProcessId: PROCESS_B }]),
    },
    {
      result: "リクエストに、固有プロセス『経理処理をする』の ID が含まれる",
      check: ({ sent }) => expect(sent).toContain(PROCESS_B),
    },
    {
      result: "リクエストに、固有プロセスの名称『経理処理をする』が含まれる",
      check: ({ sent }) => expect(sent).toContain("経理処理をする"),
    },
    {
      result: "リクエストに、回答『毎朝確認する』が含まれる",
      check: ({ sent }) => expect(sent).toContain("毎朝確認する"),
    },
    {
      result: "リクエストに、システム化状況の項目『システムの割合(%)』が含まれる",
      check: ({ sent }) => expect(sent).toContain("システムの割合(%)"),
    },
  ];
  for (const row of rows) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: "正常系",
        steps: [{ Given: row.given, When: [WHEN], Then: row.result }],
      },
      async () => {
        row.check(await runProcessLinkReader());
      },
    );
  }
});

describe("[外部連携:Claude API]間接業務の読み取りの AI 呼び出し", () => {
  const WHEN =
    "間接業務の読み取りを、ビジネス『小売店』、ビジネスモデル『モノ仕入販売型』、守りの投資の対象の間接業務『経費精算』、間接部門向け製品『経費精算クラウド』を指定して呼び出す";
  const analysis = {
    targetId: INDIRECT_TASK_ID,
    problemSummary: "紙の申請が滞る",
    productFits: [
      {
        productId: INDIRECT_PRODUCT_ID,
        fit: "fits",
        capabilities: "申請の電子化に対応する",
        requiredSetup: "",
        missingRequirements: [],
        confirmations: [],
        evidenceUrls: [indirectProduct.evidenceUrl],
      },
    ],
  };

  async function runIndirectTaskAnalyzer() {
    const { client, requests } = createClaudeFetchStub([
      { kind: "message", text: JSON.stringify({ analyses: [analysis] }) },
    ]);
    const analyses = await new ClaudeIndirectTaskAnalyzer(client).analyzeIndirectTasks({
      businessName: "小売店",
      businessModelName: "モノ仕入販売型",
      targets: [indirectTarget],
      indirectProducts: [indirectProduct],
    });
    return { analyses, requests, sent: JSON.stringify(requests[0]?.body.messages) };
  }

  const rows: {
    given?: string;
    result: string;
    check: (result: Awaited<ReturnType<typeof runIndirectTaskAnalyzer>>) => void;
  }[] = [
    {
      result: "Sonnet 5.5 に、リクエストされる",
      check: ({ requests }) => expect(requests[0]?.body.model).toBe("claude-sonnet-5-5"),
    },
    {
      result: "思考の深さは medium で指定される",
      check: ({ requests }) => expect(requests[0]?.body.output_config?.effort).toBe("medium"),
    },
    {
      result: "リクエストに、間接業務『経費精算』の ID が含まれる",
      check: ({ sent }) => expect(sent).toContain(INDIRECT_TASK_ID),
    },
    {
      result: "リクエストに、間接部門向け製品の名称『経費精算クラウド』が含まれる",
      check: ({ sent }) => expect(sent).toContain("経費精算クラウド"),
    },
    {
      given: "AI が、間接業務『経費精算』の困りごとの要約『紙の申請が滞る』を返すとき",
      result: "間接業務『経費精算』の困りごとの要約は『紙の申請が滞る』になる",
      check: ({ analyses }) => expect(analyses[0]?.problemSummary).toBe("紙の申請が滞る"),
    },
    {
      given: "AI が、間接部門向け製品『経費精算クラウド』の適合『fits』を返すとき",
      result: "間接部門向け製品『経費精算クラウド』の適合は『fits』になる",
      check: ({ analyses }) => expect(analyses[0]?.productFits[0]?.fit).toBe("fits"),
    },
    {
      given: "AI が、間接部門向け製品『経費精算クラウド』の対応機能『申請の電子化に対応する』を返すとき",
      result: "間接部門向け製品『経費精算クラウド』の対応機能は『申請の電子化に対応する』になる",
      check: ({ analyses }) => expect(analyses[0]?.productFits[0]?.capabilities).toBe("申請の電子化に対応する"),
    },
    {
      given: "AI が、間接部門向け製品『経費精算クラウド』の根拠URL『https://example.com/evidence/indirect』を返すとき",
      result: "間接部門向け製品『経費精算クラウド』の根拠URLは『https://example.com/evidence/indirect』になる",
      check: ({ analyses }) =>
        expect(analyses[0]?.productFits[0]?.evidenceUrls).toEqual(["https://example.com/evidence/indirect"]),
    },
  ];
  for (const row of rows) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: "正常系",
        steps: [{ Given: row.given, When: [WHEN], Then: row.result }],
      },
      async () => {
        row.check(await runIndirectTaskAnalyzer());
      },
    );
  }
});

describe("[外部連携:Claude API]IT導入提案の AI 呼び出し", () => {
  const WHEN =
    "提案の生成を、攻めの投資の対象『接客する』、守りの投資の対象『経費精算』、候補製品『接客支援くん』『予約くん』、間接業務『経費精算』の困りごとの要約『紙の申請が滞る』を指定して呼び出す";
  const output = {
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
  };

  async function runInvestmentProposer() {
    const { client, requests } = createClaudeFetchStub([{ kind: "message", text: JSON.stringify(output) }]);
    const draft = await new ClaudeInvestmentProposer(client).proposeInvestments(
      createProposalRequest({ targets: [offenseInvestmentTarget, indirectTarget] }),
      [{ targetId: INDIRECT_TASK_ID, problemSummary: "紙の申請が滞る", productFits: [] }],
    );
    return { draft, requests, sent: JSON.stringify(requests[0]?.body.messages) };
  }

  const rows: {
    given?: string;
    result: string;
    check: (result: Awaited<ReturnType<typeof runInvestmentProposer>>) => void;
  }[] = [
    {
      result: "Sonnet 5.5 に、リクエストされる",
      check: ({ requests }) => expect(requests[0]?.body.model).toBe("claude-sonnet-5-5"),
    },
    {
      result: "思考の深さは medium で指定される",
      check: ({ requests }) => expect(requests[0]?.body.output_config?.effort).toBe("medium"),
    },
    {
      result: "リクエストに、攻めの投資の対象『接客する』の ID が含まれる",
      check: ({ sent }) => expect(sent).toContain(OFFENSE_INVESTMENT_PROCESS_ID),
    },
    {
      result: "リクエストに、候補製品の名称『接客支援くん』が含まれる",
      check: ({ sent }) => expect(sent).toContain(businessProduct.name),
    },
    {
      result: "リクエストに、間接業務『経費精算』の困りごとの要約『紙の申請が滞る』が含まれる",
      check: ({ sent }) => expect(sent).toContain("紙の申請が滞る"),
    },
    {
      given: "AI が、攻めの投資の対象『接客する』の提案を返すとき",
      result: "提案は、攻めの投資の対象『接客する』の 1 件になる",
      check: ({ draft }) => expect(draft.targetProposals).toMatchObject([{ targetId: OFFENSE_INVESTMENT_PROCESS_ID }]),
    },
    {
      given: "AI が、攻めの投資の対象『接客する』の提案として、実装方法『パッケージの導入』を返すとき",
      result: "提案の実装方法は『パッケージの導入』になる",
      check: ({ draft }) => expect(draft.targetProposals[0]?.implementationMethod).toBe("パッケージの導入"),
    },
    {
      given: "AI が、攻めの投資の対象『接客する』の提案として、要点『導入すること』を返すとき",
      result: "提案の要点は『導入すること』になる",
      check: ({ draft }) => expect(draft.targetProposals[0]?.summary).toBe("導入すること"),
    },
    {
      given: "AI が、攻めの投資の対象『接客する』の提案として、何をすべきか『導入する』を返すとき",
      result: "提案の何をすべきかは『導入する』になる",
      check: ({ draft }) => expect(draft.targetProposals[0]?.whatToDo).toBe("導入する"),
    },
    {
      given: "AI が、攻めの投資の対象『接客する』の提案として、理由『強みを支える』を返すとき",
      result: "提案の理由は『強みを支える』になる",
      check: ({ draft }) => expect(draft.targetProposals[0]?.reason).toBe("強みを支える"),
    },
    {
      given: "AI が、攻めの投資の対象『接客する』の提案として、メリット『時間が減る』を返すとき",
      result: "提案のメリットは『時間が減る』になる",
      check: ({ draft }) => expect(draft.targetProposals[0]?.benefit).toBe("時間が減る"),
    },
    {
      given: "AI が、活用案を返さないとき",
      result: "活用案は 0 件になる",
      check: ({ draft }) => expect(draft.utilizationIdeas).toEqual([]),
    },
  ];
  for (const row of rows) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: "正常系",
        steps: [{ Given: row.given, When: [WHEN], Then: row.result }],
      },
      async () => {
        row.check(await runInvestmentProposer());
      },
    );
  }
});
