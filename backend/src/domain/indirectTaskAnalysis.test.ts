import { describe, expect } from "vitest";
import { defineCase } from "../test/defineCase";
import {
  createProductFit,
  createProposalText,
  INDIRECT_EVIDENCE_URL,
  INDIRECT_PRODUCT_ID,
  INDIRECT_TASK_ID,
  indirectTarget,
  OFFENSE_INVESTMENT_PROCESS_ID,
} from "../test/proposalFixtures";
import { createTestId } from "../test/testId";
import { AiOutputInvalidError } from "./errors";
import { combineProposalDrafts, verifyIndirectTaskAnalyses } from "./indirectTaskAnalysis";

const analysis = {
  targetId: INDIRECT_TASK_ID,
  problemSummary: "紙の申請が滞る",
  productFits: [createProductFit(INDIRECT_PRODUCT_ID, INDIRECT_EVIDENCE_URL)],
};

const verifyExpenseTask = (reading: string) =>
  `間接業務『経費精算』と、${reading}を指定して、間接業務の読み取りをバリデーションする`;

describe("[本体:IT導入提案:診断の実行]間接業務の読み取りのバリデーション", () => {
  const VALID_ANALYSIS =
    "困りごとの要約『紙の申請が滞る』と、製品『経費精算クラウド』が根拠URL『https://example.com/evidence/indirect』を根拠に適合するという判定を持つ、間接業務『経費精算』の AI の読み取り 1 件";

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [verifyExpenseTask(VALID_ANALYSIS)],
          Then: "間接業務『経費精算』の読み取りの困りごとの要約は、『紙の申請が滞る』になる",
        },
      ],
    },
    () => {
      const [verified] = verifyIndirectTaskAnalyses([indirectTarget], [analysis]);

      expect(verified?.problemSummary).toBe("紙の申請が滞る");
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [verifyExpenseTask(VALID_ANALYSIS)],
          Then: "間接業務『経費精算』の読み取りの製品の適合は、製品『経費精算クラウド』が根拠URL『https://example.com/evidence/indirect』を根拠に適合する 1 件になる",
        },
      ],
    },
    () => {
      const [verified] = verifyIndirectTaskAnalyses([indirectTarget], [analysis]);

      expect(verified?.productFits.map((fit) => [fit.productId, fit.fit, fit.evidenceUrls])).toEqual([
        [INDIRECT_PRODUCT_ID, "fits", [INDIRECT_EVIDENCE_URL]],
      ]);
    },
  );

  const invalidAnalysisCases = [
    {
      when: verifyExpenseTask("AI の読み取り 0 件"),
      viewpoints: ["件数・有無"],
      expected: "AI の読み取りに、間接業務『経費精算』が無いことを示すエラーになる",
      message: "間接業務の読み取りが無い",
      analyses: [],
    },
    {
      when: verifyExpenseTask(
        "間接業務『経費精算』の AI の読み取り 1 件と、指定していない間接業務の AI の読み取り 1 件",
      ),
      viewpoints: ["同値分割"],
      expected: "AI の読み取りに、指定していない間接業務が含まれていることを示すエラーになる",
      message: "間接業務の読み取りが、対象にしていないIDを指している",
      analyses: [analysis, { ...analysis, targetId: createTestId(999) }],
    },
    {
      when: verifyExpenseTask("間接業務『経費精算』の AI の読み取り 2 件"),
      viewpoints: ["同値分割"],
      expected: "AI の読み取りに、間接業務『経費精算』が重複していることを示すエラーになる",
      message: "同じ間接業務の読み取りが重複している",
      analyses: [analysis, analysis],
    },
    {
      when: verifyExpenseTask("空白だけの困りごとの要約を持つ、間接業務『経費精算』の AI の読み取り 1 件"),
      viewpoints: ["境界値"],
      expected: "AI の読み取りの困りごとの要約が空であることを示すエラーになる",
      message: "間接業務の問題の要約が空",
      analyses: [{ ...analysis, problemSummary: "  " }],
    },
  ] as const;

  for (const row of invalidAnalysisCases) {
    defineCase(
      {
        種別: "単体テスト",
        正常異常: "異常系",
        観点: row.viewpoints,
        steps: [{ When: [row.when], Then: row.expected }],
      },
      () => {
        const verifyAnalyses = () => verifyIndirectTaskAnalyses([indirectTarget], row.analyses);

        expect(verifyAnalyses).toThrow(AiOutputInvalidError);
        expect(verifyAnalyses).toThrow(row.message);
      },
    );
  }
});

describe("[本体:IT導入提案:診断の実行]間接業務の困りごとの読み取りと製品の提案", () => {
  const COMBINE_WHEN =
    "間接業務『経費精算』の困りごとの要約『紙の申請が滞る』と、製品『経費精算クラウド』が根拠URL『https://example.com/evidence/indirect』を根拠に適合するという判定の読み取りと、固有プロセス『接客する』の提案文と、読み取りとは別の根拠URL『https://example.com/other』を根拠とする適合判定を含む間接業務『経費精算』の提案文を指定して、間接業務の読み取りと提案文を合成する";

  function combineDrafts() {
    const otherFit = createProductFit(createTestId(998), "https://example.com/other");
    return combineProposalDrafts([analysis], {
      targetProposals: [
        createProposalText(OFFENSE_INVESTMENT_PROCESS_ID),
        { ...createProposalText(INDIRECT_TASK_ID), productFits: [otherFit] },
      ],
      utilizationIdeas: [],
    });
  }

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [COMBINE_WHEN],
          Then: "間接業務『経費精算』の提案の困りごとの要約は、読み取りの『紙の申請が滞る』になる",
        },
      ],
    },
    () => {
      const proposal = combineDrafts().targetProposals.find(({ targetId }) => targetId === INDIRECT_TASK_ID);

      expect(proposal?.problemSummary).toBe("紙の申請が滞る");
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [COMBINE_WHEN],
          Then: "間接業務『経費精算』の提案の製品の適合は、製品『経費精算クラウド』が根拠URL『https://example.com/evidence/indirect』を根拠に適合する 1 件になる",
        },
      ],
    },
    () => {
      const proposal = combineDrafts().targetProposals.find(({ targetId }) => targetId === INDIRECT_TASK_ID);

      expect(proposal?.productFits.map((fit) => [fit.productId, fit.fit, fit.evidenceUrls])).toEqual([
        [INDIRECT_PRODUCT_ID, "fits", [INDIRECT_EVIDENCE_URL]],
      ]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [COMBINE_WHEN],
          Then: "固有プロセス『接客する』の提案の困りごとの要約は、空になる",
        },
      ],
    },
    () => {
      const proposal = combineDrafts().targetProposals.find(
        ({ targetId }) => targetId === OFFENSE_INVESTMENT_PROCESS_ID,
      );

      expect(proposal?.problemSummary).toBe("");
    },
  );
});
