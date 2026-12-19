import { afterEach, beforeEach, describe, expect, vi } from "vitest";
import {
  AiOutputInvalidError,
  AiUnavailableError,
  BusinessNotFoundError,
  DailyLimitReachedError,
  InvalidDiagnosisRequestError,
} from "../domain/errors";
import { defineCase } from "../test/defineCase";
import {
  createDiagnosisAnswers,
  createDiagnosisHarness,
  createIndirectTaskAnswer,
  createLaborSavingAnswer,
  createValueCreationAnswer,
  MASTER_IDS,
} from "../test/diagnosisHarness";
import {
  BUSINESS_EVIDENCE_URL,
  BUSINESS_PRODUCT_ID,
  createProductFit,
  createProposalText,
  INDIRECT_EVIDENCE_URL,
  INDIRECT_PRODUCT_ID,
} from "../test/proposalFixtures";
import { createTestId } from "../test/testId";

const CLIENT = "203.0.113.1";

const NO_PROPOSAL = "提案が 1 件も返らない";
const NO_PROPOSAL_BOUNDARY_GIVEN = "AI が、回答した固有プロセスのコア度をすべて 1 点と採点するとき";
const NO_PROPOSAL_BOUNDARY_WHEN =
  "価値創出の固有プロセス『接客する』をシステムの割合 0%で、省力化の固有プロセス『経理処理をする』を専任 4 人・システムの割合 100%・困りごとありで、間接業務『経費精算』を専任・兼任ともに空欄・システムの割合 0%・困りごとありで回答して、診断を送信する";

let harness: ReturnType<typeof createDiagnosisHarness>;

beforeEach(() => {
  harness = createDiagnosisHarness();
});

function scoreAll(coreness: number) {
  harness.corenessScorer.uniformCoreness = coreness;
}

function diagnoseTwoValueCreationProcesses() {
  return harness.diagnose(
    createDiagnosisAnswers({
      valueCreationProcesses: [
        createValueCreationAnswer(MASTER_IDS.serviceProcess),
        createValueCreationAnswer(MASTER_IDS.packingProcess),
      ],
    }),
    CLIENT,
  );
}

function diagnoseDefenseInvestmentRanking() {
  return harness.diagnose(
    createDiagnosisAnswers({
      laborSavingProcesses: [
        createLaborSavingAnswer(MASTER_IDS.accountingProcess, 4),
        createLaborSavingAnswer(MASTER_IDS.shippingProcess, 1),
      ],
      indirectTasks: [
        createIndirectTaskAnswer(MASTER_IDS.expenseTask, 3),
        createIndirectTaskAnswer(MASTER_IDS.recruitTask, 2),
      ],
    }),
    CLIENT,
  );
}

function diagnoseDefenseInvestmentProcess(systemPercent: number) {
  return harness.diagnose(
    createDiagnosisAnswers({
      laborSavingProcesses: [createLaborSavingAnswer(MASTER_IDS.accountingProcess, 4, systemPercent)],
    }),
    CLIENT,
  );
}

function diagnoseBlankAndFullTimeIndirectTasks() {
  return harness.diagnose(
    createDiagnosisAnswers({
      indirectTasks: [
        createIndirectTaskAnswer(MASTER_IDS.expenseTask, undefined),
        createIndirectTaskAnswer(MASTER_IDS.recruitTask, 1),
      ],
    }),
    CLIENT,
  );
}

function diagnoseExpenseTask(clientAddress = CLIENT) {
  return harness.diagnose(
    createDiagnosisAnswers({ indirectTasks: [createIndirectTaskAnswer(MASTER_IDS.expenseTask, 2)] }),
    clientAddress,
  );
}

function stubExpenseTaskAnalysis() {
  harness.indirectTaskAnalyzer.analyses = [
    {
      targetId: MASTER_IDS.expenseTask,
      problemSummary: "領収書の確認に時間がかかる",
      productFits: [createProductFit(INDIRECT_PRODUCT_ID, INDIRECT_EVIDENCE_URL)],
    },
  ];
  harness.investmentProposer.draft = {
    targetProposals: [createProposalText(MASTER_IDS.expenseTask, { candidateProductIds: [INDIRECT_PRODUCT_ID] })],
    utilizationIdeas: [],
  };
}

function diagnoseNoProposalBoundary() {
  return harness.diagnose(
    createDiagnosisAnswers({
      valueCreationProcesses: [createValueCreationAnswer(MASTER_IDS.serviceProcess)],
      laborSavingProcesses: [createLaborSavingAnswer(MASTER_IDS.accountingProcess, 4, 100)],
      indirectTasks: [createIndirectTaskAnswer(MASTER_IDS.expenseTask, undefined, 0)],
    }),
    CLIENT,
  );
}

describe("[本体:IT導入提案:診断の実行]攻めの投資の対象の選定", () => {
  const TWO_PROCESSES_WHEN =
    "価値創出の固有プロセス『接客する』と価値創出の固有プロセス『梱包する』を、どちらもシステムの割合 0%で回答して、診断を送信する";

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          Given: "AI が、回答した固有プロセスのコア度をすべて 2 点と採点するとき",
          When: ["価値創出の固有プロセス『接客する』をシステムの割合 100%で回答して、診断を送信する"],
          Then: "固有プロセス『接客する』の結果が、提案の対象になる",
        },
      ],
    },
    async () => {
      scoreAll(2);

      const result = await harness.diagnose(
        createDiagnosisAnswers({ valueCreationProcesses: [createValueCreationAnswer(MASTER_IDS.serviceProcess, 100)] }),
        CLIENT,
      );

      expect(result.valueCreationResults[0]?.isProposalTarget).toBe(true);
    },
  );

  const corenessOrderCases = [
    {
      given:
        "AI が、固有プロセス『接客する』をコア度 2 点、固有プロセス『梱包する』をコア度 3 点と採点し、『接客する』『梱包する』をコア度の高い順に並べるとき",
      scores: [
        { processId: MASTER_IDS.serviceProcess, coreness: 2 },
        { processId: MASTER_IDS.packingProcess, coreness: 3 },
      ],
    },
    {
      given:
        "AI が、固有プロセス『接客する』と固有プロセス『梱包する』をどちらもコア度 2 点と採点し、『梱包する』『接客する』をコア度の高い順に並べるとき",
      scores: [
        { processId: MASTER_IDS.packingProcess, coreness: 2 },
        { processId: MASTER_IDS.serviceProcess, coreness: 2 },
      ],
    },
  ];

  for (const row of corenessOrderCases) {
    defineCase(
      {
        種別: "単体テスト",
        正常異常: "正常系",
        steps: [
          {
            Given: row.given,
            When: [TWO_PROCESSES_WHEN],
            Then: "提案が、固有プロセス『梱包する』、固有プロセス『接客する』の攻めの投資の順に返る",
          },
        ],
      },
      async () => {
        harness.corenessScorer.scores = row.scores;

        const result = await diagnoseTwoValueCreationProcesses();

        expect(result.proposals.map((proposal) => [proposal.kind, proposal.target.id])).toEqual([
          ["offenseInvestment", MASTER_IDS.packingProcess],
          ["offenseInvestment", MASTER_IDS.serviceProcess],
        ]);
      },
    );
  }

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          Given: "AI が、回答した固有プロセスのコア度をすべて 1 点と採点するとき",
          When: ["価値創出の固有プロセス『接客する』をシステムの割合 0%で回答して、診断を送信する"],
          Then: "固有プロセス『接客する』の結果が、提案の対象にならない",
        },
      ],
    },
    async () => {
      scoreAll(1);

      const result = await harness.diagnose(
        createDiagnosisAnswers({ valueCreationProcesses: [createValueCreationAnswer(MASTER_IDS.serviceProcess, 0)] }),
        CLIENT,
      );

      expect(result.valueCreationResults[0]?.isProposalTarget).toBe(false);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          Given: "AI が、回答した固有プロセスのコア度をすべて 1 点と採点するとき",
          When: ["価値創出の固有プロセス『接客する』をシステムの割合 0%で回答して、診断を送信する"],
          Then: NO_PROPOSAL,
        },
      ],
    },
    async () => {
      scoreAll(1);

      const result = await harness.diagnose(
        createDiagnosisAnswers({ valueCreationProcesses: [createValueCreationAnswer(MASTER_IDS.serviceProcess, 0)] }),
        CLIENT,
      );

      expect(result.proposals).toEqual([]);
    },
  );
});

describe("[本体:IT導入提案:診断の実行]コア度の採点のリクエストの要否の判定", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: "AI の採点を呼び出せないとき",
          When: ["価値創出の固有プロセス『接客する』の質問に、すべて「わからない・特になし」と答えて、診断を送信する"],
          Then: NO_PROPOSAL,
        },
      ],
    },
    async () => {
      harness.corenessScorer.failure = new AiUnavailableError("呼び出してはいけない");

      const result = await harness.diagnose(
        createDiagnosisAnswers({
          valueCreationProcesses: [createValueCreationAnswer(MASTER_IDS.serviceProcess, 0, "unknown")],
        }),
        CLIENT,
      );

      expect(result.proposals).toEqual([]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: "AI の採点を呼び出せないとき",
          When: ["価値創出の固有プロセス『接客する』の質問に、すべて「わからない・特になし」と答えて、診断を送信する"],
          Then: "固有プロセス『接客する』の結果のコア度が 0 点になる",
        },
      ],
    },
    async () => {
      harness.corenessScorer.failure = new AiUnavailableError("呼び出してはいけない");

      const result = await harness.diagnose(
        createDiagnosisAnswers({
          valueCreationProcesses: [createValueCreationAnswer(MASTER_IDS.serviceProcess, 0, "unknown")],
        }),
        CLIENT,
      );

      expect(result.valueCreationResults[0]?.coreness).toBe(0);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗", "件数・有無"],
      steps: [
        {
          Given: "AI の採点を呼び出せないとき",
          When: ["価値創出の固有プロセス『接客する』の回答を、強みごとの回答なしで指定して、診断を送信する"],
          Then: "固有プロセス『接客する』の結果のコア度が 0 点になる",
        },
      ],
    },
    async () => {
      harness.corenessScorer.failure = new AiUnavailableError("呼び出してはいけない");

      const result = await harness.diagnose(
        createDiagnosisAnswers({
          valueCreationProcesses: [{ ...createValueCreationAnswer(MASTER_IDS.serviceProcess), answers: [] }],
        }),
        CLIENT,
      );

      expect(result.valueCreationResults[0]?.coreness).toBe(0);
    },
  );
});

const BUSINESS_PRODUCT_IS_CANDIDATE = "『接客支援くん』が『接客する』の候補製品で";
const describeBusinessProductIdea = (processName: string) =>
  `AI が『接客支援くん』を固有プロセス『${processName}』にも使う活用案として挙げるとき`;
const describeServiceProcessDiagnosis = (forms: string) =>
  `ビジネス『小売店』、形態${forms}、強み『対応が早い』、価値創出の固有プロセス『接客する』の回答『毎朝確認する』を指定して、診断を送信する`;

function stubBusinessProductIdea(ideaProcessId: string) {
  harness.corenessScorer.scores = [{ processId: MASTER_IDS.serviceProcess, coreness: 3 }];
  harness.investmentProposer.draft = {
    targetProposals: [
      createProposalText(MASTER_IDS.serviceProcess, {
        productFits: [createProductFit(BUSINESS_PRODUCT_ID, BUSINESS_EVIDENCE_URL)],
        candidateProductIds: [BUSINESS_PRODUCT_ID],
      }),
    ],
    utilizationIdeas: [
      { productId: BUSINESS_PRODUCT_ID, processId: ideaProcessId, idea: "接客履歴を活かして使う", confirmations: [] },
    ],
  };
}

describe("[本体:IT導入提案:診断の実行]選んだ形態に当てはまる提案の対象でない固有プロセスへの活用案", () => {
  let warnLog: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    warnLog = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  afterEach(() => {
    warnLog.mockRestore();
  });

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["同値分割"],
      steps: [
        {
          Given: `${BUSINESS_PRODUCT_IS_CANDIDATE}、${describeBusinessProductIdea("梱包する")}`,
          When: [describeServiceProcessDiagnosis("『店舗』")],
          Then: "診断結果の活用案は、製品『接客支援くん』、固有プロセス『梱包する』の 1 件になる",
        },
      ],
    },
    async () => {
      stubBusinessProductIdea(MASTER_IDS.packingProcess);

      const result = await harness.diagnose(
        createDiagnosisAnswers({
          valueCreationProcesses: [createValueCreationAnswer(MASTER_IDS.serviceProcess)],
        }),
        CLIENT,
      );

      expect(result.utilizationIdeas.map(({ productName, processName }) => ({ productName, processName }))).toEqual([
        { productName: "接客支援くん", processName: "梱包する" },
      ]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["同値分割"],
      steps: [
        {
          Given: `固有プロセス『梱包する』のコア度が 1 点で、${BUSINESS_PRODUCT_IS_CANDIDATE}、${describeBusinessProductIdea("梱包する")}`,
          When: [
            "ビジネス『小売店』、形態『店舗』、強み『対応が早い』、価値創出の固有プロセス『接客する』の回答『毎朝確認する』、価値創出の固有プロセス『梱包する』の回答『毎日梱包する』を指定して、診断を送信する",
          ],
          Then: "診断結果の活用案は、製品『接客支援くん』、固有プロセス『梱包する』の 1 件になる",
        },
      ],
    },
    async () => {
      stubBusinessProductIdea(MASTER_IDS.packingProcess);
      harness.corenessScorer.scores = [
        { processId: MASTER_IDS.serviceProcess, coreness: 3 },
        { processId: MASTER_IDS.packingProcess, coreness: 1 },
      ];
      const packingAnswer = createValueCreationAnswer(MASTER_IDS.packingProcess);

      const result = await harness.diagnose(
        createDiagnosisAnswers({
          valueCreationProcesses: [
            createValueCreationAnswer(MASTER_IDS.serviceProcess),
            {
              ...packingAnswer,
              answers: [{ strength: "対応が早い", question: "質問", answer: { kind: "text", text: "毎日梱包する" } }],
            },
          ],
        }),
        CLIENT,
      );

      expect(result.utilizationIdeas.map(({ productName, processName }) => ({ productName, processName }))).toEqual([
        { productName: "接客支援くん", processName: "梱包する" },
      ]);
    },
  );

  const excludedIdeaCases = [
    {
      given: `${BUSINESS_PRODUCT_IS_CANDIDATE}、${describeBusinessProductIdea("接客する")}`,
      ideaProcessId: MASTER_IDS.serviceProcess,
    },
    {
      given: `${BUSINESS_PRODUCT_IS_CANDIDATE}、${describeBusinessProductIdea("ECサイトを更新する")}`,
      ideaProcessId: MASTER_IDS.ecOnlyProcess,
    },
  ];

  for (const row of excludedIdeaCases) {
    defineCase(
      {
        種別: "単体テスト",
        正常異常: "異常系",
        観点: ["同値分割"],
        steps: [
          {
            Given: row.given,
            When: [describeServiceProcessDiagnosis("『店舗』")],
            Then: "診断結果の活用案は 0 件になる",
          },
        ],
      },
      async () => {
        stubBusinessProductIdea(row.ideaProcessId);

        const result = await harness.diagnose(
          createDiagnosisAnswers({
            valueCreationProcesses: [createValueCreationAnswer(MASTER_IDS.serviceProcess)],
          }),
          CLIENT,
        );

        expect(result.utilizationIdeas).toEqual([]);
      },
    );
  }

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["同値分割"],
      steps: [
        {
          Given: `${BUSINESS_PRODUCT_IS_CANDIDATE}、${describeBusinessProductIdea("ECサイトを更新する")}`,
          When: [describeServiceProcessDiagnosis("『店舗』『独自EC』")],
          Then: "診断結果の活用案は、製品『接客支援くん』、固有プロセス『ECサイトを更新する』の 1 件になる",
        },
      ],
    },
    async () => {
      stubBusinessProductIdea(MASTER_IDS.ecOnlyProcess);

      const result = await harness.diagnose(
        createDiagnosisAnswers({
          selectedFormIds: [MASTER_IDS.storeForm, MASTER_IDS.ecForm],
          valueCreationProcesses: [createValueCreationAnswer(MASTER_IDS.serviceProcess)],
        }),
        CLIENT,
      );

      expect(result.utilizationIdeas.map(({ productName, processName }) => ({ productName, processName }))).toEqual([
        { productName: "接客支援くん", processName: "ECサイトを更新する" },
      ]);
    },
  );
});

describe("[本体:IT導入提案:診断の実行]診断結果の算出", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "AI が、回答した固有プロセスのコア度をすべて 2 点と採点するとき",
          When: ["価値創出の固有プロセス『接客する』を回答して、診断を送信する"],
          Then: "固有プロセス『接客する』の結果のコア度が 2 点になる",
        },
      ],
    },
    async () => {
      scoreAll(2);

      const result = await harness.diagnose(
        createDiagnosisAnswers({ valueCreationProcesses: [createValueCreationAnswer(MASTER_IDS.serviceProcess)] }),
        CLIENT,
      );

      expect(result.valueCreationResults[0]?.coreness).toBe(2);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [
            "価値創出の固有プロセス『接客する』を、システムの割合 40%、データ分析とデータ連携を使っている状態で回答して、診断を送信する",
          ],
          Then: "固有プロセス『接客する』の結果のシステム化状況が、システムの割合 40%、データ分析の利用あり、データ連携の利用ありになる",
        },
      ],
    },
    async () => {
      scoreAll(0);
      const answer = createValueCreationAnswer(MASTER_IDS.serviceProcess, 40);

      const result = await harness.diagnose(
        createDiagnosisAnswers({
          valueCreationProcesses: [
            { ...answer, systemization: { ...answer.systemization, usesDataAnalysis: true, usesDataLinkage: true } },
          ],
        }),
        CLIENT,
      );

      expect(result.valueCreationResults[0]?.systemization).toMatchObject({
        systemPercent: 40,
        usesDataAnalysis: true,
        usesDataLinkage: true,
      });
    },
  );
});

describe("[本体:IT導入提案:診断の実行]システム化状況の点数", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [
            "価値創出の固有プロセス『接客する』を、システムの割合 40%、データ分析とデータ連携を使っている状態で回答して、診断を送信する",
          ],
          Then: "固有プロセス『接客する』の結果のシステム化状況の点数が 12 点になる",
        },
      ],
    },
    async () => {
      scoreAll(0);
      const answer = createValueCreationAnswer(MASTER_IDS.serviceProcess, 40);

      const result = await harness.diagnose(
        createDiagnosisAnswers({
          valueCreationProcesses: [
            { ...answer, systemization: { ...answer.systemization, usesDataAnalysis: true, usesDataLinkage: true } },
          ],
        }),
        CLIENT,
      );

      expect(result.valueCreationResults[0]?.systemization.score).toBe(12);
    },
  );
});

describe("[本体:IT導入提案:診断の実行]守りの投資の対象の選定", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["境界値", "件数・有無"],
      steps: [
        {
          When: [
            "専任 4 人の省力化の固有プロセス『経理処理をする』、専任 1 人の省力化の固有プロセス『出荷伝票を作る』、専任 3 人の間接業務『経費精算』、専任 2 人の間接業務『採用』を、いずれもシステムの割合 0%、困りごとありで回答して、診断を送信する",
          ],
          Then: "提案が 3 件返る",
        },
      ],
    },
    async () => {
      const result = await diagnoseDefenseInvestmentRanking();

      expect(result.proposals).toHaveLength(3);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",

      steps: [
        {
          When: [
            "専任 4 人の省力化の固有プロセス『経理処理をする』、専任 1 人の省力化の固有プロセス『出荷伝票を作る』、専任 3 人の間接業務『経費精算』、専任 2 人の間接業務『採用』を、いずれもシステムの割合 0%、困りごとありで回答して、診断を送信する",
          ],
          Then: "提案が、『経理処理をする』『経費精算』『採用』の業務の順に返る",
        },
      ],
    },
    async () => {
      const result = await diagnoseDefenseInvestmentRanking();

      expect(result.proposals.map((proposal) => proposal.target.id)).toEqual([
        MASTER_IDS.accountingProcess,
        MASTER_IDS.expenseTask,
        MASTER_IDS.recruitTask,
      ]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["境界値", "件数・有無"],
      steps: [
        {
          When: [
            "専任 4 人の省力化の固有プロセス『経理処理をする』、専任 1 人の省力化の固有プロセス『出荷伝票を作る』、専任 3 人の間接業務『経費精算』、専任 2 人の間接業務『採用』を、いずれもシステムの割合 0%、困りごとありで回答して、診断を送信する",
          ],
          Then: "固有プロセス『出荷伝票を作る』の結果が、提案の対象にならない",
        },
      ],
    },
    async () => {
      const result = await diagnoseDefenseInvestmentRanking();

      expect(result.laborSavingResults.find((item) => item.processId === MASTER_IDS.shippingProcess)).toMatchObject({
        isProposalTarget: false,
      });
    },
  );

  const noDefenseProposalCases = [
    {
      when: "間接業務『経費精算』を、専任 3 人、システムの割合 0%、困りごとなしで回答して、診断を送信する",
      viewpoints: ["外部依存の失敗"],
      answers: createDiagnosisAnswers({
        indirectTasks: [createIndirectTaskAnswer(MASTER_IDS.expenseTask, 3, 0, false)],
      }),
    },
    {
      when: "省力化の固有プロセス『経理処理をする』を、専任 4 人、システムの割合 100%、困りごとありで回答して、診断を送信する",
      viewpoints: ["外部依存の失敗"],
      answers: createDiagnosisAnswers({
        laborSavingProcesses: [createLaborSavingAnswer(MASTER_IDS.accountingProcess, 4, 100)],
      }),
    },
  ] as const;

  for (const row of noDefenseProposalCases) {
    defineCase(
      {
        種別: "単体テスト",
        正常異常: "異常系",
        観点: row.viewpoints,
        steps: [{ Given: "AI の提案を呼び出せないとき", When: [row.when], Then: NO_PROPOSAL }],
      },
      async () => {
        harness.investmentProposer.failure = new AiUnavailableError("呼び出してはいけない");

        const result = await harness.diagnose(row.answers, CLIENT);

        expect(result.proposals).toEqual([]);
      },
    );
  }

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [
            "省力化の固有プロセス『経理処理をする』を、専任 4 人、システムの割合 70%、困りごとありで回答して、診断を送信する",
          ],
          Then: "固有プロセス『経理処理をする』の結果が、提案の対象になる",
        },
      ],
    },
    async () => {
      const result = await diagnoseDefenseInvestmentProcess(70);

      expect(result.laborSavingResults[0]?.isProposalTarget).toBe(true);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [
            "省力化の固有プロセス『経理処理をする』を、専任 4 人、システムの割合 70%、困りごとありで回答して、診断を送信する",
          ],
          Then: "守りの投資の提案が 1 件返る",
        },
      ],
    },
    async () => {
      const result = await diagnoseDefenseInvestmentProcess(70);

      expect(result.proposals.map((proposal) => proposal.kind)).toEqual(["defenseInvestment"]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [
            "省力化の固有プロセス『経理処理をする』を、専任 4 人、システムの割合 100%、困りごとありで回答して、診断を送信する",
          ],
          Then: "固有プロセス『経理処理をする』の結果が、提案の対象にならない",
        },
      ],
    },
    async () => {
      const result = await diagnoseDefenseInvestmentProcess(100);

      expect(result.laborSavingResults[0]?.isProposalTarget).toBe(false);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: ["間接業務『採用』を、専任 0 人、システムの割合 0%、困りごとありで回答して、診断を送信する"],
          Then: NO_PROPOSAL,
        },
      ],
    },
    async () => {
      const result = await harness.diagnose(
        createDiagnosisAnswers({ indirectTasks: [createIndirectTaskAnswer(MASTER_IDS.recruitTask, 0)] }),
        CLIENT,
      );

      expect(result.proposals).toEqual([]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["エッジケース"],
      steps: [
        {
          When: ["間接業務『経費精算』を専任・兼任ともに空欄で、間接業務『採用』を専任 1 人で回答して、診断を送信する"],
          Then: "間接業務『経費精算』の結果が、提案の対象にならない",
        },
      ],
    },
    async () => {
      const result = await diagnoseBlankAndFullTimeIndirectTasks();

      expect(result.indirectTaskResults.find((item) => item.indirectTaskId === MASTER_IDS.expenseTask)).toMatchObject({
        isProposalTarget: false,
      });
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["エッジケース"],
      steps: [
        {
          When: ["間接業務『経費精算』を専任・兼任ともに空欄で、間接業務『採用』を専任 1 人で回答して、診断を送信する"],
          Then: "間接業務の結果が、『採用』『経費精算』の順に並ぶ",
        },
      ],
    },
    async () => {
      const result = await diagnoseBlankAndFullTimeIndirectTasks();

      expect(result.indirectTaskResults.map((item) => item.indirectTaskId)).toEqual([
        MASTER_IDS.recruitTask,
        MASTER_IDS.expenseTask,
      ]);
    },
  );
});

describe("[本体:IT導入提案:診断の実行]専任換算人数の算定", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["エッジケース"],
      steps: [
        {
          When: ["間接業務『経費精算』を専任・兼任ともに空欄で、間接業務『採用』を専任 1 人で回答して、診断を送信する"],
          Then: "間接業務『経費精算』の結果の専任換算人数が算定されない",
        },
      ],
    },
    async () => {
      const result = await diagnoseBlankAndFullTimeIndirectTasks();

      expect(
        result.indirectTaskResults.find((item) => item.indirectTaskId === MASTER_IDS.expenseTask)?.fullTimeEquivalent,
      ).toBeUndefined();
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["同値分割"],
      steps: [
        {
          When: ["間接業務『経費精算』を、専任 2 人、システムの割合 40%で回答して、診断を送信する"],
          Then: "間接業務『経費精算』の結果の専任換算人数が 2 人になる",
        },
      ],
    },
    async () => {
      const result = await harness.diagnose(
        createDiagnosisAnswers({ indirectTasks: [createIndirectTaskAnswer(MASTER_IDS.expenseTask, 2, 40)] }),
        CLIENT,
      );

      expect(result.indirectTaskResults[0]?.fullTimeEquivalent).toBe(2);
    },
  );
});

describe("[本体:IT導入提案:診断の実行]システム未導入分の専任換算人数の算定", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [
            "省力化の固有プロセス『経理処理をする』を、専任 4 人、システムの割合 60%、困りごとありで回答して、診断を送信する",
          ],
          Then: "固有プロセス『経理処理をする』の結果のシステム未導入分の専任換算人数が 1.6 人になる",
        },
      ],
    },
    async () => {
      const result = await diagnoseDefenseInvestmentProcess(60);

      expect(result.laborSavingResults[0]?.notIntroducedFullTimeEquivalent).toBe(1.6);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["同値分割"],
      steps: [
        {
          When: ["間接業務『経費精算』を、専任 2 人、システムの割合 40%で回答して、診断を送信する"],
          Then: "間接業務『経費精算』の結果のシステム未導入分の専任換算人数が 1.2 人になる",
        },
      ],
    },
    async () => {
      const result = await harness.diagnose(
        createDiagnosisAnswers({ indirectTasks: [createIndirectTaskAnswer(MASTER_IDS.expenseTask, 2, 40)] }),
        CLIENT,
      );

      expect(result.indirectTaskResults[0]?.notIntroducedFullTimeEquivalent).toBe(1.2);
    },
  );
});

describe("[本体:事業内容入力:診断の送信]診断の送信内容のバリデーション", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: "ビジネス『卸売店』が登録されていないとき",
          When: ["ビジネス『卸売店』を指定して、診断を送信する"],
          Then: "ビジネスが見つからないエラーになる",
        },
      ],
    },
    async () => {
      await expect(
        harness.diagnose(createDiagnosisAnswers({ businessId: MASTER_IDS.unknownBusiness }), CLIENT),
      ).rejects.toThrow(BusinessNotFoundError);
    },
  );

  const invalidInputCases = [
    {
      step: {
        Given: "販売形態を選ぶビジネス『小売店』が登録されているとき",
        When: ["販売形態を 1 つも選ばずに、診断を送信する"],
        Then: "販売形態が 1 つも選ばれていないことを示すエラーになる",
      },
      viewpoints: ["件数・有無"],
      message: "販売形態を1つも選んでいない",
      answers: createDiagnosisAnswers({ selectedFormIds: [] }),
    },
    {
      step: {
        Given: "固有プロセス『ECサイトを更新する』の適用形態が、形態『独自EC』だけのとき",
        When: ["販売形態『店舗』を選び、価値創出の固有プロセス『ECサイトを更新する』を回答して、診断を送信する"],
        Then: "診断の対象にない固有プロセスが指定されたことを示すエラーになる",
      },
      viewpoints: ["同値分割"],
      message: "診断の対象にない",
      answers: createDiagnosisAnswers({
        valueCreationProcesses: [createValueCreationAnswer(MASTER_IDS.ecOnlyProcess)],
      }),
    },
    {
      step: {
        When: ["価値創出の固有プロセス『接客する』を重ねて 2 回回答して、診断を送信する"],
        Then: "固有プロセス『接客する』の回答が重複していることを示すエラーになる",
      },
      viewpoints: ["件数・有無"],
      message: "プロセスの回答が重複している",
      answers: createDiagnosisAnswers({
        valueCreationProcesses: [
          createValueCreationAnswer(MASTER_IDS.serviceProcess),
          createValueCreationAnswer(MASTER_IDS.serviceProcess),
        ],
      }),
    },
    {
      step: {
        Given: "間接業務『棚卸し』が登録されていないとき",
        When: ["間接業務『棚卸し』を専任 1 人で回答して、診断を送信する"],
        Then: "存在しない間接業務が回答されたことを示すエラーになる",
      },
      viewpoints: ["件数・有無"],
      message: "回答された間接業務が存在しない",
      answers: createDiagnosisAnswers({ indirectTasks: [createIndirectTaskAnswer(createTestId(98), 1)] }),
    },
    {
      step: {
        When: [
          "強み『品質が高い』だけを入力し、価値創出の固有プロセス『接客する』について強み『対応が早い』の質問に回答して、診断を送信する",
        ],
        Then: "回答の強みが入力した強みにないことを示すエラーになる",
      },
      viewpoints: ["同値分割"],
      message: "回答の強みが、入力した強みにない",
      answers: createDiagnosisAnswers({
        strengths: ["品質が高い"],
        valueCreationProcesses: [createValueCreationAnswer(MASTER_IDS.serviceProcess)],
      }),
    },
  ] as const;

  for (const row of invalidInputCases) {
    defineCase({ 種別: "単体テスト", 正常異常: "異常系", 観点: row.viewpoints, steps: [row.step] }, async () => {
      const attempt = harness.diagnose(row.answers, CLIENT);

      await expect(attempt).rejects.toThrow(InvalidDiagnosisRequestError);
      await expect(attempt).rejects.toThrow(row.message);
    });
  }
});

describe("[本体:診断の利用上限]AI を呼ぶ操作の回数の上限", () => {
  const limitReachedCases = [
    {
      given: "AI を呼ぶ操作の回数が、接続元ごとの利用上限に達していて",
      scope: "client",
      result: "接続元ごとの利用上限に達したエラーになる",
    },
    {
      given: "AI を呼ぶ操作の回数が、全体の利用上限に達していて",
      scope: "total",
      result: "全体の利用上限に達したエラーになる",
    },
  ] as const;

  for (const row of limitReachedCases) {
    defineCase(
      {
        種別: "単体テスト",
        正常異常: "異常系",
        観点: ["境界値", "外部依存の失敗"],
        steps: [
          {
            Given: `${row.given}、間接業務の読み取りの AI を呼び出せないとき`,
            When: ["間接業務『経費精算』を、専任 2 人、システムの割合 0%、困りごとありで回答して、診断を送信する"],
            Then: row.result,
          },
        ],
      },
      async () => {
        harness.consumeAiOperation.failure = new DailyLimitReachedError(row.scope);
        harness.indirectTaskAnalyzer.failure = new AiUnavailableError("呼び出してはいけない");

        const attempt = diagnoseExpenseTask();

        await expect(attempt).rejects.toThrow(DailyLimitReachedError);
        await expect(attempt).rejects.toMatchObject({ scope: row.scope });
      },
    );
  }
});

describe("[外部連携:Claude API]診断中の AI の失敗", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗", "回復確認"],
      steps: [
        {
          Given: "AI の採点を呼び出せないとき",
          When: ["価値創出の固有プロセス『接客する』を回答して、診断を送信する"],
          Then: "AI が利用できないことを示すエラーになる",
        },
        {
          Given: "AI の採点を呼び出せて、回答した固有プロセスのコア度をすべて 1 点と採点するとき",
          When: ["価値創出の固有プロセス『接客する』を回答して、診断を送信する"],
          Then: "固有プロセス『接客する』の結果のコア度が 1 点になる",
        },
      ],
    },
    async () => {
      const answers = createDiagnosisAnswers({
        valueCreationProcesses: [createValueCreationAnswer(MASTER_IDS.serviceProcess)],
      });
      harness.corenessScorer.failure = new AiUnavailableError("接続できない");
      await expect(harness.diagnose(answers, CLIENT)).rejects.toThrow(AiUnavailableError);

      harness.corenessScorer.failure = undefined;
      scoreAll(1);
      const result = await harness.diagnose(answers, CLIENT);

      expect(result.valueCreationResults[0]?.coreness).toBe(1);
    },
  );

  const expenseTaskRecoveryCases = [
    {
      failing: "AI の提案を呼び出せないとき",
      available: "AI の提案を呼び出せるとき",
      fail: () => {
        harness.investmentProposer.failure = new AiUnavailableError("接続できない");
      },
      recover: () => {
        harness.investmentProposer.failure = undefined;
      },
    },
    {
      failing: "AI の間接業務の読み取りを呼び出せないとき",
      available: "AI の間接業務の読み取りを呼び出せるとき",
      fail: () => {
        harness.indirectTaskAnalyzer.failure = new AiUnavailableError("接続できない");
      },
      recover: () => {
        harness.indirectTaskAnalyzer.failure = undefined;
      },
    },
  ];

  for (const row of expenseTaskRecoveryCases) {
    defineCase(
      {
        種別: "単体テスト",
        正常異常: "異常系",
        観点: ["外部依存の失敗", "回復確認"],
        steps: [
          {
            Given: row.failing,
            When: ["間接業務『経費精算』を、専任 2 人、システムの割合 0%、困りごとありで回答して、診断を送信する"],
            Then: "AI が利用できないことを示すエラーになる",
          },
          {
            Given: row.available,
            When: ["間接業務『経費精算』を、専任 2 人、システムの割合 0%、困りごとありで回答して、診断を送信する"],
            Then: "提案が、間接業務『経費精算』の 1 件だけになる",
          },
        ],
      },
      async () => {
        row.fail();
        await expect(diagnoseExpenseTask()).rejects.toThrow(AiUnavailableError);

        row.recover();
        const result = await diagnoseExpenseTask();

        expect(result.proposals.map((proposal) => proposal.target.id)).toEqual([MASTER_IDS.expenseTask]);
      },
    );
  }

  const invalidAiOutputCases = [
    {
      step: {
        Given: "AI が、回答した固有プロセスのコア度の採点を返さないとき",
        When: ["価値創出の固有プロセス『接客する』を回答して、診断を送信する"],
        Then: "AI の採点に、リクエストした固有プロセスが無いことを示すエラーになる",
      },
      message: "採点結果に、採点をリクエストしたプロセスIDが無い",
      run: () => {
        harness.corenessScorer.scores = [];
        return harness.diagnose(
          createDiagnosisAnswers({ valueCreationProcesses: [createValueCreationAnswer(MASTER_IDS.serviceProcess)] }),
          CLIENT,
        );
      },
    },
    {
      step: {
        Given: "AI が、提案の対象の業務の提案を 1 件も返さないとき",
        When: ["間接業務『経費精算』を、専任 2 人、システムの割合 0%、困りごとありで回答して、診断を送信する"],
        Then: "AI の提案に、間接業務『経費精算』が無いことを示すエラーになる",
      },
      message: "対象の提案が無い",
      run: () => {
        harness.investmentProposer.draft = { targetProposals: [], utilizationIdeas: [] };
        return diagnoseExpenseTask();
      },
    },
  ] as const;

  for (const row of invalidAiOutputCases) {
    defineCase({ 種別: "単体テスト", 正常異常: "異常系", 観点: ["件数・有無"], steps: [row.step] }, async () => {
      const attempt = row.run();

      await expect(attempt).rejects.toThrow(AiOutputInvalidError);
      await expect(attempt).rejects.toThrow(row.message);
    });
  }

  const invalidAnalysisCases = [
    {
      given: "AI が、間接業務『経費精算』の読み取りを返さないとき",
      viewpoints: ["件数・有無"],
      expected: "AI の読み取りに、間接業務『経費精算』が無いことを示すエラーになる",
      message: "間接業務の読み取りが無い",
      analyses: [],
    },
    {
      given: "AI が、間接業務『経費精算』の困りごとの要約を空文字で返すとき",
      viewpoints: ["境界値"],
      expected: "AI の読み取りの困りごとの要約が空であることを示すエラーになる",
      message: "間接業務の問題の要約が空",
      analyses: [{ targetId: MASTER_IDS.expenseTask, problemSummary: "", productFits: [] }],
    },
  ] as const;

  for (const row of invalidAnalysisCases) {
    defineCase(
      {
        種別: "単体テスト",
        正常異常: "異常系",
        観点: row.viewpoints,
        steps: [
          {
            Given: row.given,
            When: ["間接業務『経費精算』を、専任 2 人、システムの割合 0%、困りごとありで回答して、診断を送信する"],
            Then: row.expected,
          },
        ],
      },
      async () => {
        harness.indirectTaskAnalyzer.analyses = [...row.analyses];

        const attempt = diagnoseExpenseTask();

        await expect(attempt).rejects.toThrow(AiOutputInvalidError);
        await expect(attempt).rejects.toThrow(row.message);
      },
    );
  }
});

describe("[本体:IT導入提案:診断の実行]間接業務の困りごとの読み取りと製品の提案", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["件数・有無", "外部依存の失敗"],
      steps: [
        {
          Given: "AI の間接業務の読み取りを呼び出せないとき",
          When: [
            "省力化の固有プロセス『経理処理をする』を、専任 4 人、システムの割合 0%、困りごとありで回答して、診断を送信する",
          ],
          Then: "提案が、固有プロセス『経理処理をする』の 1 件だけになる",
        },
      ],
    },
    async () => {
      harness.indirectTaskAnalyzer.failure = new AiUnavailableError("呼び出してはいけない");

      const result = await diagnoseDefenseInvestmentProcess(0);

      expect(result.proposals.map((proposal) => proposal.target.id)).toEqual([MASTER_IDS.accountingProcess]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "AI が、間接業務『経費精算』の困りごとを『領収書の確認に時間がかかる』と要約するとき",
          When: ["間接業務『経費精算』を、専任 2 人、システムの割合 0%、困りごとありで回答して、診断を送信する"],
          Then: "間接業務『経費精算』の提案の困りごとの要約は、『領収書の確認に時間がかかる』になる",
        },
      ],
    },
    async () => {
      stubExpenseTaskAnalysis();

      const result = await diagnoseExpenseTask();

      expect(result.proposals[0]?.problemSummary).toBe("領収書の確認に時間がかかる");
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given:
            "AI が、間接業務『経費精算』について製品『経費精算クラウド』が使えると判定し、提案でも製品『経費精算クラウド』を候補に挙げるとき",
          When: ["間接業務『経費精算』を、専任 2 人、システムの割合 0%、困りごとありで回答して、診断を送信する"],
          Then: "間接業務『経費精算』の提案の候補製品が、『経費精算クラウド』の 1 件だけになる",
        },
      ],
    },
    async () => {
      stubExpenseTaskAnalysis();

      const result = await diagnoseExpenseTask();

      expect(result.proposals[0]?.candidateProducts.map((product) => product.productId)).toEqual([INDIRECT_PRODUCT_ID]);
    },
  );
});

describe("[本体:IT導入提案:診断の実行]提案の対象がない診断の結果", () => {
  const noProposalCases = [
    {
      viewpoints: ["件数・有無"],
      step: {
        When: ["価値創出の固有プロセスも省力化の業務も回答せずに、診断を送信する"],
        Then: NO_PROPOSAL,
      },
      run: () => harness.diagnose(createDiagnosisAnswers(), CLIENT),
    },
    {
      viewpoints: ["境界値"],
      step: {
        Given: NO_PROPOSAL_BOUNDARY_GIVEN,
        When: [NO_PROPOSAL_BOUNDARY_WHEN],
        Then: NO_PROPOSAL,
      },
      run: () => {
        scoreAll(1);
        return diagnoseNoProposalBoundary();
      },
    },
  ] as const;

  for (const row of noProposalCases) {
    defineCase({ 種別: "単体テスト", 正常異常: "正常系", 観点: row.viewpoints, steps: [row.step] }, async () => {
      const result = await row.run();

      expect(result.proposals).toEqual([]);
    });
  }
});

describe("[本体:IT導入提案:診断の実行]提案が1件もないときの理由の判定", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          When: ["価値創出の固有プロセスも省力化の業務も回答せずに、診断を送信する"],
          Then: "提案が1件もないときの理由に『no_related_process』が含まれる",
        },
      ],
    },
    async () => {
      const result = await harness.diagnose(createDiagnosisAnswers(), CLIENT);

      expect(result.noProposalReasons).toContain("no_related_process");
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          When: ["価値創出の固有プロセスも省力化の業務も回答せずに、診断を送信する"],
          Then: "提案が1件もないときの理由に『no_labor_saving_issue』が含まれる",
        },
      ],
    },
    async () => {
      const result = await harness.diagnose(createDiagnosisAnswers(), CLIENT);

      expect(result.noProposalReasons).toContain("no_labor_saving_issue");
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          Given: NO_PROPOSAL_BOUNDARY_GIVEN,
          When: [NO_PROPOSAL_BOUNDARY_WHEN],
          Then: "提案が1件もないときの理由に『labor_saving_systemized』が含まれる",
        },
      ],
    },
    async () => {
      scoreAll(1);

      const result = await diagnoseNoProposalBoundary();

      expect(result.noProposalReasons).toContain("labor_saving_systemized");
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          Given: NO_PROPOSAL_BOUNDARY_GIVEN,
          When: [NO_PROPOSAL_BOUNDARY_WHEN],
          Then: "提案が1件もないときの理由に『labor_saving_unmeasurable』が含まれる",
        },
      ],
    },
    async () => {
      scoreAll(1);

      const result = await diagnoseNoProposalBoundary();

      expect(result.noProposalReasons).toContain("labor_saving_unmeasurable");
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          When: ["間接業務『経費精算』を、専任 2 人、システムの割合 0%、困りごとありで回答して、診断を送信する"],
          Then: "提案が1件もないときの理由は 0 件になる",
        },
      ],
    },
    async () => {
      const result = await diagnoseExpenseTask();

      expect(result.noProposalReasons).toEqual([]);
    },
  );
});
