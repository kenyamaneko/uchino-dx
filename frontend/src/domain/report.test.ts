import type { DiagnoseResponse, SystemizationResult } from "@uchino-dx/api-contract";
import { describe, expect } from "vitest";
import { defineCase } from "../test/defineCase";
import {
  buildAxisTicks,
  buildIndirectChartRows,
  buildProcessRows,
  buildStars,
  formatSystemizationBreakdown,
  listNoProposalReasonMessages,
  type ReportContext,
} from "./report";

function buildSystemization(
  score: number,
  systemPercent: number,
  usesDataAnalysis: boolean,
  usesDataLinkage: boolean,
): SystemizationResult {
  return { score, systemPercent, usesDataAnalysis, usesDataLinkage };
}

const emptyResponse: DiagnoseResponse = {
  valueCreationResults: [],
  laborSavingResults: [],
  indirectTaskResults: [],
  proposals: [],
  noProposalReasons: [],
  utilizationIdeas: [],
  hasExcludedCandidatesOrIdeas: false,
};

describe("[本体:IT導入提案:診断結果レポート]システム化状況の点数の区切り", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: ["システム化状況の点数の上限30点を5等分した区切りを作る"],
          Then: "システム化状況の点数の区切りは0、6、12、18、24、30点になる",
        },
      ],
    },
    () => {
      expect(buildAxisTicks(30, 5)).toEqual([0, 6, 12, 18, 24, 30]);
    },
  );
});

describe("[本体:IT導入提案:診断結果レポート]間接業務の並び順", () => {
  const context: ReportContext = {
    businessName: "金属加工",
    processes: [],
    indirectTasks: [
      { id: "task-a", name: "請求・入金確認" },
      { id: "task-b", name: "給与計算" },
      { id: "task-c", name: "経費精算" },
      { id: "task-d", name: "採用" },
    ],
  };
  const baseResult = {
    notIntroducedFullTimeEquivalent: null,
    systemization: buildSystemization(0, 0, false, false),
    isProposalTarget: false,
  };

  function buildRowNames(results: { indirectTaskId: string; fullTimeEquivalent: number | null }[]): string[] {
    const response: DiagnoseResponse = {
      ...emptyResponse,
      indirectTaskResults: results.map((result) => ({ ...baseResult, ...result })),
    };
    return buildIndirectChartRows(context, response).map((row) => row.name);
  }

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "診断結果の専任換算人数が、間接業務『給与計算』0.45人、間接業務『請求・入金確認』0.6人の順であるとき",
          When: ["回答した間接業務『請求・入金確認』『給与計算』で、間接部門の図の行を並べる"],
          Then: "行は、『請求・入金確認』『給与計算』の順に並ぶ",
        },
      ],
    },
    () => {
      expect(
        buildRowNames([
          { indirectTaskId: "task-b", fullTimeEquivalent: 0.45 },
          { indirectTaskId: "task-a", fullTimeEquivalent: 0.6 },
        ]),
      ).toEqual(["請求・入金確認", "給与計算"]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "診断結果の専任換算人数が、間接業務『請求・入金確認』0.6人、間接業務『採用』0.6人の順であるとき",
          When: ["回答した間接業務『請求・入金確認』『採用』で、間接部門の図の行を並べる"],
          Then: "行は、『請求・入金確認』『採用』の順に並ぶ",
        },
      ],
    },
    () => {
      expect(
        buildRowNames([
          { indirectTaskId: "task-a", fullTimeEquivalent: 0.6 },
          { indirectTaskId: "task-d", fullTimeEquivalent: 0.6 },
        ]),
      ).toEqual(["請求・入金確認", "採用"]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: "診断結果の専任換算人数が、間接業務『経費精算』が未算定、間接業務『給与計算』0.45人の順であるとき",
          When: ["回答した間接業務『経費精算』『給与計算』で、間接部門の図の行を並べる"],
          Then: "行は、『給与計算』『経費精算』の順に並ぶ",
        },
      ],
    },
    () => {
      expect(
        buildRowNames([
          { indirectTaskId: "task-c", fullTimeEquivalent: null },
          { indirectTaskId: "task-b", fullTimeEquivalent: 0.45 },
        ]),
      ).toEqual(["給与計算", "経費精算"]);
    },
  );
});

describe("[本体:IT導入提案:診断結果レポート]強みとシステム化状況の表", () => {
  const context: ReportContext = {
    businessName: "金属加工",
    processes: [
      { id: "process-value", name: "加工方法を決定する", diagnosisType: "value_creation" },
      { id: "process-labor", name: "加工実績を記録する", diagnosisType: "labor_saving" },
      { id: "process-missing", name: "出荷を手配する", diagnosisType: "labor_saving" },
    ],
    indirectTasks: [],
  };
  const response: DiagnoseResponse = {
    ...emptyResponse,
    valueCreationResults: [
      {
        processId: "process-value",
        coreness: 2,
        systemization: buildSystemization(4, 40, false, false),
        isProposalTarget: true,
      },
    ],
    laborSavingResults: [
      {
        processId: "process-labor",
        fullTimeEquivalent: 0.2,
        notIntroducedFullTimeEquivalent: 0.06,
        systemization: buildSystemization(7, 70, false, false),
        isProposalTarget: false,
      },
    ],
  };
  const GIVEN_ROWS =
    "診断結果に、価値創出の固有プロセス『加工方法を決定する』と省力化の固有プロセス『加工実績を記録する』の結果だけがあるとき";
  const GIVEN_CORENESS =
    "診断結果に、価値創出の固有プロセス『加工方法を決定する』のコア度2と、省力化の固有プロセス『加工実績を記録する』の結果だけがあるとき";
  const GIVEN_SYSTEMIZATION =
    "診断結果に、価値創出の固有プロセス『加工方法を決定する』のシステム化状況4点と、省力化の固有プロセス『加工実績を記録する』のシステム化状況7点の結果だけがあるとき";
  const GIVEN_PROPOSAL_TARGET =
    "診断結果に、提案の対象である価値創出の固有プロセス『加工方法を決定する』と、提案の対象でない省力化の固有プロセス『加工実績を記録する』の結果だけがあるとき";
  const WHEN_TABLE =
    "回答した固有プロセス『加工方法を決定する』『加工実績を記録する』『出荷を手配する』で、強みとシステム化状況の表の行を作る";

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: GIVEN_ROWS,
          When: [WHEN_TABLE],
          Then: "表の行は、『加工方法を決定する』『加工実績を記録する』の2件だけになる",
        },
      ],
    },
    () => {
      expect(buildProcessRows(context, response).map((row) => row.name)).toEqual([
        "加工方法を決定する",
        "加工実績を記録する",
      ]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: GIVEN_CORENESS,
          When: [WHEN_TABLE],
          Then: "行のコア度は、『加工方法を決定する』が2、『加工実績を記録する』は無しになる",
        },
      ],
    },
    () => {
      expect(buildProcessRows(context, response).map((row) => row.coreness)).toEqual([2, null]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: GIVEN_SYSTEMIZATION,
          When: [WHEN_TABLE],
          Then: "行のシステム化状況は、『加工方法を決定する』が4点、『加工実績を記録する』が7点になる",
        },
      ],
    },
    () => {
      expect(buildProcessRows(context, response).map((row) => row.systemization.score)).toEqual([4, 7]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: GIVEN_PROPOSAL_TARGET,
          When: [WHEN_TABLE],
          Then: "提案の対象の行は、『加工方法を決定する』だけになる",
        },
      ],
    },
    () => {
      const rows = buildProcessRows(context, response);
      expect(rows.filter((row) => row.isProposalTarget).map((row) => row.name)).toEqual(["加工方法を決定する"]);
    },
  );
});

describe("[本体:IT導入提案:診断結果レポート]コア度の表示", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          When: ["コア度0の表示を作る"],
          Then: "コア度の表示は、3点のうち0点分だけが強調される",
        },
      ],
    },
    () => {
      expect(buildStars(0)).toEqual([false, false, false]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          When: ["コア度3の表示を作る"],
          Then: "コア度の表示は、3点のうち3点分が強調される",
        },
      ],
    },
    () => {
      expect(buildStars(3)).toEqual([true, true, true]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: ["コア度2の表示を作る"],
          Then: "コア度の表示は、3点のうち2点分だけが強調される",
        },
      ],
    },
    () => {
      expect(buildStars(2)).toEqual([true, true, false]);
    },
  );
});

describe("[本体:IT導入提案:診断結果レポート]システム化状況の項目", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["同値分割"],
      steps: [
        {
          When: ["システムの割合40%、データ分析なし、データ連携なしで、システム化状況の項目を作る"],
          Then: "システム化状況の項目は『40%・分析と連携なし』になる",
        },
      ],
    },
    () => {
      expect(formatSystemizationBreakdown(buildSystemization(4, 40, false, false))).toBe("40%・分析と連携なし");
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["同値分割"],
      steps: [
        {
          When: ["システムの割合70%、データ分析あり、データ連携ありで、システム化状況の項目を作る"],
          Then: "システム化状況の項目は『70%・分析と連携あり』になる",
        },
      ],
    },
    () => {
      expect(formatSystemizationBreakdown(buildSystemization(14, 70, true, true))).toBe("70%・分析と連携あり");
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["同値分割"],
      steps: [
        {
          When: ["システムの割合60%、データ分析あり、データ連携なしで、システム化状況の項目を作る"],
          Then: "システム化状況の項目は『60%・分析あり・連携なし』になる",
        },
      ],
    },
    () => {
      expect(formatSystemizationBreakdown(buildSystemization(12, 60, true, false))).toBe("60%・分析あり・連携なし");
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["同値分割"],
      steps: [
        {
          When: ["システムの割合60%、データ分析なし、データ連携ありで、システム化状況の項目を作る"],
          Then: "システム化状況の項目は『60%・分析なし・連携あり』になる",
        },
      ],
    },
    () => {
      expect(formatSystemizationBreakdown(buildSystemization(12, 60, false, true))).toBe("60%・分析なし・連携あり");
    },
  );
});

describe("[本体:IT導入提案:診断結果レポート]提案が1件もないときの理由の表示", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "診断結果の、提案が1件もないときの理由が『no_related_process』だけのとき",
          When: ["提案が1件もないときの理由の文を作る"],
          Then: "提案が1件もないときの理由の文は、『強みと関連するプロセスを見つけられませんでした。』だけになる",
        },
      ],
    },
    () => {
      expect(listNoProposalReasonMessages(["no_related_process"])).toEqual([
        "強みと関連するプロセスを見つけられませんでした。",
      ]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "診断結果の、提案が1件もないときの理由が『no_labor_saving_issue』だけのとき",
          When: ["提案が1件もないときの理由の文を作る"],
          Then: "提案が1件もないときの理由の文は、『困りごとのある業務がありませんでした。』だけになる",
        },
      ],
    },
    () => {
      expect(listNoProposalReasonMessages(["no_labor_saving_issue"])).toEqual([
        "困りごとのある業務がありませんでした。",
      ]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "診断結果の、提案が1件もないときの理由が『labor_saving_systemized』だけのとき",
          When: ["提案が1件もないときの理由の文を作る"],
          Then: "提案が1件もないときの理由の文は、『システム化が十分に進んでいて、提案できることがありませんでした。』だけになる",
        },
      ],
    },
    () => {
      expect(listNoProposalReasonMessages(["labor_saving_systemized"])).toEqual([
        "システム化が十分に進んでいて、提案できることがありませんでした。",
      ]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "診断結果の、提案が1件もないときの理由が『labor_saving_unmeasurable』だけのとき",
          When: ["提案が1件もないときの理由の文を作る"],
          Then: "提案が1件もないときの理由の文は、『困りごとのある業務は、人数を計算できませんでした。』だけになる",
        },
      ],
    },
    () => {
      expect(listNoProposalReasonMessages(["labor_saving_unmeasurable"])).toEqual([
        "困りごとのある業務は、人数を計算できませんでした。",
      ]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given:
            "診断結果の、提案が1件もないときの理由が、『labor_saving_unmeasurable』『no_related_process』『no_labor_saving_issue』の順で3件あるとき",
          When: ["提案が1件もないときの理由の文を作る"],
          Then: "提案が1件もないときの理由の文は、『強みと関連するプロセスを見つけられませんでした。』『困りごとのある業務がありませんでした。』『困りごとのある業務は、人数を計算できませんでした。』の順になる",
        },
      ],
    },
    () => {
      expect(
        listNoProposalReasonMessages(["labor_saving_unmeasurable", "no_related_process", "no_labor_saving_issue"]),
      ).toEqual([
        "強みと関連するプロセスを見つけられませんでした。",
        "困りごとのある業務がありませんでした。",
        "困りごとのある業務は、人数を計算できませんでした。",
      ]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: "診断結果の、提案が1件もないときの理由が0件のとき",
          When: ["提案が1件もないときの理由の文を作る"],
          Then: "提案が1件もないときの理由の文は0件になる",
        },
      ],
    },
    () => {
      expect(listNoProposalReasonMessages([])).toEqual([]);
    },
  );
});
