import { describe, expect } from "vitest";
import { defineCase } from "../test/defineCase";
import {
  BUSINESS_EVIDENCE_URL,
  BUSINESS_PRODUCT_ID,
  businessProduct,
  createProductFit,
  createProposalDraft,
  createProposalRequest,
  createTargetDraft,
  INDIRECT_EVIDENCE_URL,
  INDIRECT_PRODUCT_ID,
  INDIRECT_TASK_ID,
  indirectTarget,
  NON_PROPOSAL_TARGET_PROCESS_ID,
  OFFENSE_INVESTMENT_PROCESS_ID,
  OTHER_BUSINESS_PRODUCT_ID,
  offenseInvestmentTarget,
} from "../test/proposalFixtures";
import { createTestId } from "../test/testId";
import { AiOutputInvalidError } from "./errors";
import { assembleInvestmentProposals, type Proposal } from "./investmentProposal";

const BUSINESS_PRODUCT_REGISTRATION = "製品『接客支援くん』が根拠URL『https://example.com/evidence/business』";
const OTHER_BUSINESS_PRODUCT_REGISTRATION = "製品『予約くん』が根拠URL『https://example.com/evidence/other』";
const INDIRECT_PRODUCT_REGISTRATION = "製品『経費精算クラウド』が根拠URL『https://example.com/evidence/indirect』";

const registeredInMaster = (...registrations: string[]) =>
  `診断マスターに、${registrations.join("、")}で登録されているとき`;

const assembleForProcess = (aiProposal: string) =>
  `固有プロセス『接客する』と、${aiProposal}を指定して、提案を組み立てる`;
const assembleForIndirectTask = (aiProposal: string) =>
  `間接業務『経費精算』と、${aiProposal}を指定して、提案を組み立てる`;
const assembleForProcessAndIndirectTask = (aiProposal: string) =>
  `固有プロセス『接客する』と間接業務『経費精算』と、${aiProposal}を指定して、提案を組み立てる`;
const assembleForOffenseAndDefenseTargets = (aiProposal: string) =>
  `攻めの投資の対象の固有プロセス『接客する』と、守りの投資の対象の間接業務『経費精算』と、${aiProposal}を指定して、提案を組み立てる`;
const assembleWithNonProposalTargetProcess = (aiProposal: string) =>
  `固有プロセス『接客する』、間接業務『経費精算』と、提案の対象でない固有プロセス『仕入れる』と、${aiProposal}を指定して、提案を組み立てる`;

function findProposal(proposals: readonly Proposal[], name: string): Proposal | undefined {
  return proposals.find((proposal) => proposal.target.name === name);
}

describe("[本体:IT導入提案:診断の実行]提案の組み立て", () => {
  const ASSEMBLE_OFFENSE_AND_DEFENSE_TARGETS = assembleForOffenseAndDefenseTargets(
    "固有プロセス『接客する』には製品『接客支援くん』を、間接業務『経費精算』には困りごとの要約『紙の申請が滞る』と製品『経費精算クラウド』を、どちらも登録された根拠URLを根拠に適合すると判定して候補に挙げた、AI の提案",
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [ASSEMBLE_OFFENSE_AND_DEFENSE_TARGETS],
          Then: "提案は、固有プロセス『接客する』、間接業務『経費精算』の順に 2 件になる",
        },
      ],
    },
    () => {
      const { proposals } = assembleInvestmentProposals(createProposalRequest(), createProposalDraft());

      expect(proposals.map((proposal) => proposal.target.name)).toEqual(["接客する", "経費精算"]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [ASSEMBLE_OFFENSE_AND_DEFENSE_TARGETS],
          Then: "固有プロセス『接客する』の提案は、攻めの投資の提案になる",
        },
      ],
    },
    () => {
      const { proposals } = assembleInvestmentProposals(createProposalRequest(), createProposalDraft());

      expect(findProposal(proposals, "接客する")?.kind).toBe("offenseInvestment");
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [ASSEMBLE_OFFENSE_AND_DEFENSE_TARGETS],
          Then: "間接業務『経費精算』の提案は、守りの投資の提案になる",
        },
      ],
    },
    () => {
      const { proposals } = assembleInvestmentProposals(createProposalRequest(), createProposalDraft());

      expect(findProposal(proposals, "経費精算")?.kind).toBe("defenseInvestment");
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [ASSEMBLE_OFFENSE_AND_DEFENSE_TARGETS],
          Then: "固有プロセス『接客する』の提案に、困りごとの要約は付かない",
        },
      ],
    },
    () => {
      const { proposals } = assembleInvestmentProposals(createProposalRequest(), createProposalDraft());

      expect(findProposal(proposals, "接客する")?.problemSummary).toBeUndefined();
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [ASSEMBLE_OFFENSE_AND_DEFENSE_TARGETS],
          Then: "間接業務『経費精算』の提案の困りごとの要約は、『紙の申請が滞る』になる",
        },
      ],
    },
    () => {
      const { proposals } = assembleInvestmentProposals(createProposalRequest(), createProposalDraft());

      expect(findProposal(proposals, "経費精算")?.problemSummary).toBe("紙の申請が滞る");
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: registeredInMaster(BUSINESS_PRODUCT_REGISTRATION),
          When: [ASSEMBLE_OFFENSE_AND_DEFENSE_TARGETS],
          Then: "固有プロセス『接客する』の提案の候補製品は、『接客支援くん』になる",
        },
      ],
    },
    () => {
      const { proposals } = assembleInvestmentProposals(createProposalRequest(), createProposalDraft());

      expect(findProposal(proposals, "接客する")?.candidateProducts.map((product) => product.name)).toEqual([
        "接客支援くん",
      ]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: registeredInMaster(INDIRECT_PRODUCT_REGISTRATION),
          When: [ASSEMBLE_OFFENSE_AND_DEFENSE_TARGETS],
          Then: "間接業務『経費精算』の提案の候補製品は、『経費精算クラウド』になる",
        },
      ],
    },
    () => {
      const { proposals } = assembleInvestmentProposals(createProposalRequest(), createProposalDraft());

      expect(findProposal(proposals, "経費精算")?.candidateProducts.map((product) => product.name)).toEqual([
        "経費精算クラウド",
      ]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: registeredInMaster(BUSINESS_PRODUCT_REGISTRATION, INDIRECT_PRODUCT_REGISTRATION),
          When: [ASSEMBLE_OFFENSE_AND_DEFENSE_TARGETS],
          Then: "確認できなかった候補製品や活用案の記録は 0 件になる",
        },
      ],
    },
    () => {
      const { discarded } = assembleInvestmentProposals(createProposalRequest(), createProposalDraft());

      expect(discarded).toEqual([]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          Given:
            "診断マスターに、製品『接客支援くん』『予約管理くん』『在庫見える君』『売上分析くん』が、それぞれ根拠URL『https://example.com/evidence/1』から『https://example.com/evidence/4』で登録されているとき",
          When: [
            assembleForProcess(
              "製品『接客支援くん』『予約管理くん』『在庫見える君』『売上分析くん』の 4 件を、それぞれ登録された根拠URLを根拠に適合すると判定して、この順に候補に挙げた、AI の提案",
            ),
          ],
          Then: "候補製品は、挙げられた順に『接客支援くん』『予約管理くん』『在庫見える君』の 3 件になる",
        },
      ],
    },
    () => {
      const productNames = ["接客支援くん", "予約管理くん", "在庫見える君", "売上分析くん"];
      const products = productNames.map((name, index) => ({
        ...businessProduct,
        productId: createTestId(301 + index),
        name,
        evidenceUrls: [`https://example.com/evidence/${index + 1}`],
      }));
      const request = createProposalRequest({
        targets: [offenseInvestmentTarget],
        businessProducts: products,
      });
      const draft = createProposalDraft({
        targetProposals: [
          createTargetDraft(OFFENSE_INVESTMENT_PROCESS_ID, {
            productFits: products.map((product, index) =>
              createProductFit(product.productId, `https://example.com/evidence/${index + 1}`),
            ),
            candidateProductIds: products.map((product) => product.productId),
          }),
        ],
      });

      const { proposals } = assembleInvestmentProposals(request, draft);

      expect(proposals[0]?.candidateProducts.map((product) => product.name)).toEqual([
        "接客支援くん",
        "予約管理くん",
        "在庫見える君",
      ]);
    },
  );

  const unusableFitCases = [
    {
      given: "診断マスターに、製品『見積くん』が登録されていないとき",
      proposal: "製品『見積くん』について、適合すると判定して候補に挙げた、AI の提案",
      productFit: createProductFit(createTestId(999), BUSINESS_EVIDENCE_URL),
      candidateProductId: createTestId(999),
      discardedThen:
        "確認できなかった候補製品や活用案の記録の理由は、『候補にない製品IDの適合判定』『適合を確認できていない候補製品』の順に 2 件になる",
      discardedReasons: ["候補にない製品IDの適合判定", "適合を確認できていない候補製品"],
    },
    {
      given: registeredInMaster(BUSINESS_PRODUCT_REGISTRATION),
      proposal:
        "製品『接客支援くん』について、根拠URL『https://example.com/not-in-master』だけを根拠に、適合すると判定して候補に挙げた、AI の提案",
      productFit: createProductFit(BUSINESS_PRODUCT_ID, "https://example.com/not-in-master"),
      candidateProductId: BUSINESS_PRODUCT_ID,
      discardedThen:
        "確認できなかった候補製品や活用案の記録の理由は、『診断マスターの根拠URLに無い根拠の適合判定』『適合を確認できていない候補製品』の順に 2 件になる",
      discardedReasons: ["診断マスターの根拠URLに無い根拠の適合判定", "適合を確認できていない候補製品"],
    },
    {
      given: registeredInMaster(OTHER_BUSINESS_PRODUCT_REGISTRATION),
      proposal: "製品『予約くん』について、適合しないと判定したうえで、候補に挙げた、AI の提案",
      productFit: createProductFit(OTHER_BUSINESS_PRODUCT_ID, "https://example.com/evidence/other", {
        fit: "does_not_fit",
      }),
      candidateProductId: OTHER_BUSINESS_PRODUCT_ID,
      discardedThen: "確認できなかった候補製品や活用案の記録の理由は、『適合を確認できていない候補製品』の 1 件になる",
      discardedReasons: ["適合を確認できていない候補製品"],
    },
  ] as const;

  for (const row of unusableFitCases) {
    const assembleUnusableFit = () =>
      assembleInvestmentProposals(
        createProposalRequest({ targets: [offenseInvestmentTarget] }),
        createProposalDraft({
          targetProposals: [
            createTargetDraft(OFFENSE_INVESTMENT_PROCESS_ID, {
              productFits: [row.productFit],
              candidateProductIds: [row.candidateProductId],
            }),
          ],
        }),
      );

    defineCase(
      {
        種別: "単体テスト",
        正常異常: "異常系",
        観点: ["同値分割"],
        steps: [
          {
            Given: row.given,
            When: [assembleForProcess(row.proposal)],
            Then: "固有プロセス『接客する』の提案の候補製品は、0 件になる",
          },
        ],
      },
      () => {
        const { proposals } = assembleUnusableFit();

        expect(proposals[0]?.candidateProducts).toEqual([]);
      },
    );

    defineCase(
      {
        種別: "単体テスト",
        正常異常: "異常系",
        観点: ["同値分割"],
        steps: [{ Given: row.given, When: [assembleForProcess(row.proposal)], Then: row.discardedThen }],
      },
      () => {
        const { discarded } = assembleUnusableFit();

        expect(discarded.map((record) => record.reason)).toEqual(row.discardedReasons);
      },
    );
  }

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["同値分割"],
      steps: [
        {
          Given: registeredInMaster(BUSINESS_PRODUCT_REGISTRATION),
          When: [
            assembleForProcess(
              "製品『接客支援くん』について、根拠URL『https://example.com/evidence/business』と根拠URL『https://example.com/made-up』の両方を挙げて、適合すると判定し、候補に挙げた、AI の提案",
            ),
          ],
          Then: "候補製品『接客支援くん』の根拠URLは、『https://example.com/evidence/business』だけになる",
        },
      ],
    },
    () => {
      const request = createProposalRequest({ targets: [offenseInvestmentTarget] });
      const draft = createProposalDraft({
        targetProposals: [
          createTargetDraft(OFFENSE_INVESTMENT_PROCESS_ID, {
            productFits: [
              createProductFit(BUSINESS_PRODUCT_ID, BUSINESS_EVIDENCE_URL, {
                evidenceUrls: [BUSINESS_EVIDENCE_URL, "https://example.com/made-up"],
              }),
            ],
            candidateProductIds: [BUSINESS_PRODUCT_ID],
          }),
        ],
      });

      const { proposals } = assembleInvestmentProposals(request, draft);

      expect(proposals[0]?.candidateProducts[0]?.evidenceUrls).toEqual([BUSINESS_EVIDENCE_URL]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["同値分割"],
      steps: [
        {
          Given: registeredInMaster(BUSINESS_PRODUCT_REGISTRATION, INDIRECT_PRODUCT_REGISTRATION),
          When: [
            assembleForIndirectTask(
              "間接業務『経費精算』の製品『経費精算クラウド』について、固有プロセス向けの製品の根拠URL『https://example.com/evidence/business』を根拠に、適合すると判定し、候補に挙げた、AI の提案",
            ),
          ],
          Then: "間接業務『経費精算』の提案の候補製品は、0 件になる",
        },
      ],
    },
    () => {
      const request = createProposalRequest({ targets: [indirectTarget] });
      const draft = createProposalDraft({
        targetProposals: [
          createTargetDraft(INDIRECT_TASK_ID, {
            productFits: [createProductFit(INDIRECT_PRODUCT_ID, BUSINESS_EVIDENCE_URL)],
            candidateProductIds: [INDIRECT_PRODUCT_ID],
          }),
        ],
      });

      const { proposals } = assembleInvestmentProposals(request, draft);

      expect(proposals[0]?.candidateProducts).toEqual([]);
    },
  );

  const PROPOSED_PRODUCT = "固有プロセス『接客する』に製品『接客支援くん』を提案し、";

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["同値分割"],
      steps: [
        {
          Given: registeredInMaster(BUSINESS_PRODUCT_REGISTRATION),
          When: [
            assembleWithNonProposalTargetProcess(
              `${PROPOSED_PRODUCT}製品『接客支援くん』を、提案の対象でない固有プロセス『仕入れる』にも使う活用案『仕入にも使う』と、確認事項『連携を確認する』を添えた、AI の提案`,
            ),
          ],
          Then: "活用案は、製品『接客支援くん』、固有プロセス『仕入れる』、内容『仕入にも使う』、確認事項『連携を確認する』の 1 件になる",
        },
      ],
    },
    () => {
      const draft = createProposalDraft({
        utilizationIdeas: [
          {
            productId: BUSINESS_PRODUCT_ID,
            processId: NON_PROPOSAL_TARGET_PROCESS_ID,
            idea: "仕入にも使う",
            confirmations: ["連携を確認する"],
          },
        ],
      });

      const { utilizationIdeas } = assembleInvestmentProposals(createProposalRequest(), draft);

      expect(utilizationIdeas).toEqual([
        {
          productId: BUSINESS_PRODUCT_ID,
          productName: "接客支援くん",
          processId: NON_PROPOSAL_TARGET_PROCESS_ID,
          processName: "仕入れる",
          idea: "仕入にも使う",
          confirmations: ["連携を確認する"],
        },
      ]);
    },
  );

  const unusableIdeaCases = [
    {
      given: registeredInMaster(BUSINESS_PRODUCT_REGISTRATION, OTHER_BUSINESS_PRODUCT_REGISTRATION),
      proposal: `${PROPOSED_PRODUCT}提案していない製品『予約くん』を、提案の対象でない固有プロセス『仕入れる』にも使う活用案を添えた、AI の提案`,
      idea: {
        productId: OTHER_BUSINESS_PRODUCT_ID,
        processId: NON_PROPOSAL_TARGET_PROCESS_ID,
        idea: "提案外の製品",
        confirmations: [],
      },
      discardedThen:
        "確認できなかった候補製品や活用案の記録の理由は、『提案の候補製品に載っていない製品の活用案』の 1 件になる",
      discardedReason: "提案の候補製品に載っていない製品の活用案",
    },
    {
      given: registeredInMaster(BUSINESS_PRODUCT_REGISTRATION),
      proposal: `${PROPOSED_PRODUCT}製品『接客支援くん』を、提案の対象にした固有プロセス『接客する』にも使う活用案を添えた、AI の提案`,
      idea: {
        productId: BUSINESS_PRODUCT_ID,
        processId: OFFENSE_INVESTMENT_PROCESS_ID,
        idea: "提案の対象にしたプロセス",
        confirmations: [],
      },
      discardedThen:
        "確認できなかった候補製品や活用案の記録の理由は、『選んだ形態に当てはまる提案の対象でない固有プロセスの一覧に載っていない固有プロセスの活用案』の 1 件になる",
      discardedReason: "選んだ形態に当てはまる提案の対象でない固有プロセスの一覧に載っていない固有プロセスの活用案",
    },
  ] as const;

  for (const row of unusableIdeaCases) {
    defineCase(
      {
        種別: "単体テスト",
        正常異常: "異常系",
        観点: ["同値分割"],
        steps: [
          {
            Given: row.given,
            When: [assembleWithNonProposalTargetProcess(row.proposal)],
            Then: "活用案は 0 件になる",
          },
        ],
      },
      () => {
        const draft = createProposalDraft({ utilizationIdeas: [row.idea] });

        const { utilizationIdeas } = assembleInvestmentProposals(createProposalRequest(), draft);

        expect(utilizationIdeas).toEqual([]);
      },
    );

    defineCase(
      {
        種別: "単体テスト",
        正常異常: "異常系",
        観点: ["同値分割"],
        steps: [
          {
            Given: row.given,
            When: [assembleWithNonProposalTargetProcess(row.proposal)],
            Then: row.discardedThen,
          },
        ],
      },
      () => {
        const draft = createProposalDraft({ utilizationIdeas: [row.idea] });

        const { discarded } = assembleInvestmentProposals(createProposalRequest(), draft);

        expect(discarded.map((record) => record.reason)).toEqual([row.discardedReason]);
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
          Given:
            "診断マスターに、製品『経費精算クラウド』が登録されていて、間接業務『経費精算』の候補製品が『経費精算クラウド』で、固有プロセス『仕入れる』が、選んだ形態に当てはまる提案の対象でない固有プロセスのとき",
          When: [
            "製品『経費精算クラウド』を、固有プロセス『仕入れる』にも使う活用案『仕入にも使う』と、確認事項『連携を確認する』を添えた、AI の提案を、提案に組み立てる",
          ],
          Then: "活用案は、製品『経費精算クラウド』、固有プロセス『仕入れる』、内容『仕入にも使う』、確認事項『連携を確認する』の 1 件になる",
        },
      ],
    },
    () => {
      const request = createProposalRequest({ targets: [indirectTarget] });
      const draft = createProposalDraft({
        targetProposals: [
          createTargetDraft(INDIRECT_TASK_ID, {
            productFits: [createProductFit(INDIRECT_PRODUCT_ID, INDIRECT_EVIDENCE_URL)],
            candidateProductIds: [INDIRECT_PRODUCT_ID],
          }),
        ],
        utilizationIdeas: [
          {
            productId: INDIRECT_PRODUCT_ID,
            processId: NON_PROPOSAL_TARGET_PROCESS_ID,
            idea: "仕入にも使う",
            confirmations: ["連携を確認する"],
          },
        ],
      });

      const { utilizationIdeas } = assembleInvestmentProposals(request, draft);

      expect(utilizationIdeas).toEqual([
        {
          productId: INDIRECT_PRODUCT_ID,
          productName: "経費精算クラウド",
          processId: NON_PROPOSAL_TARGET_PROCESS_ID,
          processName: "仕入れる",
          idea: "仕入にも使う",
          confirmations: ["連携を確認する"],
        },
      ]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["エッジケース"],
      steps: [
        {
          Given:
            "診断マスターに、製品『接客支援くん』と製品『予約くん』が登録されていて、固有プロセス『接客する』が提案の対象で、候補製品が『接客支援くん』のとき",
          When: [
            "どの提案の候補製品にも無い製品『予約くん』を、固有プロセス『接客する』にも使う活用案『仕入にも使う』と、確認事項『連携を確認する』を添えた、AI の提案を、提案に組み立てる",
          ],
          Then: "確認できなかった候補製品や活用案の記録の理由は、『提案の候補製品に載っていない製品の活用案』の 1 件になる",
        },
      ],
    },
    () => {
      const request = createProposalRequest({ targets: [offenseInvestmentTarget] });
      const draft = createProposalDraft({
        targetProposals: [
          createTargetDraft(OFFENSE_INVESTMENT_PROCESS_ID, {
            productFits: [createProductFit(BUSINESS_PRODUCT_ID, BUSINESS_EVIDENCE_URL)],
            candidateProductIds: [BUSINESS_PRODUCT_ID],
          }),
        ],
        utilizationIdeas: [
          {
            productId: OTHER_BUSINESS_PRODUCT_ID,
            processId: OFFENSE_INVESTMENT_PROCESS_ID,
            idea: "仕入にも使う",
            confirmations: ["連携を確認する"],
          },
        ],
      });

      const { discarded } = assembleInvestmentProposals(request, draft);

      expect(discarded.map((record) => record.reason)).toEqual(["提案の候補製品に載っていない製品の活用案"]);
    },
  );

  const invalidDraftCases = [
    {
      proposal: "固有プロセス『接客する』の提案だけを持つ、AI の提案",
      viewpoints: ["件数・有無"],
      expected: "AI の提案に、間接業務『経費精算』が無いことを示すエラーになる",
      message: "対象の提案が無い",
      draft: createProposalDraft({ targetProposals: [createTargetDraft(OFFENSE_INVESTMENT_PROCESS_ID)] }),
    },
    {
      proposal:
        "固有プロセス『接客する』と間接業務『経費精算』の提案に加えて、指定していない対象の提案を持つ、AI の提案",
      viewpoints: [],
      expected: "AI の提案に、指定していない対象が含まれていることを示すエラーになる",
      message: "提案が、対象にしていないIDを指している",
      draft: createProposalDraft({
        targetProposals: [...createProposalDraft().targetProposals, createTargetDraft(createTestId(999))],
      }),
    },
    {
      proposal:
        "固有プロセス『接客する』と間接業務『経費精算』の提案に加えて、固有プロセス『接客する』の提案を重ねて持つ、AI の提案",
      viewpoints: ["エッジケース"],
      expected: "AI の提案に、固有プロセス『接客する』が重複していることを示すエラーになる",
      message: "同じ対象の提案が重複している",
      draft: createProposalDraft({
        targetProposals: [...createProposalDraft().targetProposals, createTargetDraft(OFFENSE_INVESTMENT_PROCESS_ID)],
      }),
    },
    {
      proposal:
        "「何をすべきか」を空白だけにした固有プロセス『接客する』の提案と、間接業務『経費精算』の提案を持つ、AI の提案",
      viewpoints: ["エッジケース"],
      expected: "AI の提案の「何をすべきか」が空であることを示すエラーになる",
      message: "提案の「何をすべきか」が空",
      draft: createProposalDraft({
        targetProposals: [
          createTargetDraft(OFFENSE_INVESTMENT_PROCESS_ID, { whatToDo: "  " }),
          createTargetDraft(INDIRECT_TASK_ID),
        ],
      }),
    },
    {
      proposal: "困りごとの要約を空にした間接業務『経費精算』の提案と、固有プロセス『接客する』の提案を持つ、AI の提案",
      viewpoints: ["エッジケース"],
      expected: "AI の提案の困りごとの要約が空であることを示すエラーになる",
      message: "提案の問題の要約が空",
      draft: createProposalDraft({
        targetProposals: [
          createTargetDraft(OFFENSE_INVESTMENT_PROCESS_ID),
          createTargetDraft(INDIRECT_TASK_ID, { problemSummary: "" }),
        ],
      }),
    },
  ] as const;

  for (const row of invalidDraftCases) {
    defineCase(
      {
        種別: "単体テスト",
        正常異常: "異常系",
        観点: row.viewpoints,
        steps: [{ When: [assembleForProcessAndIndirectTask(row.proposal)], Then: row.expected }],
      },
      () => {
        const assembleRowDraft = () => assembleInvestmentProposals(createProposalRequest(), row.draft);

        expect(assembleRowDraft).toThrow(AiOutputInvalidError);
        expect(assembleRowDraft).toThrow(row.message);
      },
    );
  }
});
