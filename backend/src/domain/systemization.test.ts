import { describe, expect } from "vitest";
import { createSystemizationWithSystemPercent } from "../test/answerFixtures";
import { defineCase } from "../test/defineCase";
import { calculateSystemizationScore } from "./systemization";

describe("[本体:IT導入提案:診断の実行]システム化状況の点数", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["同値分割"],
      steps: [
        {
          When: [
            "システムの割合 60%、データ分析の利用あり、データ連携の利用ありを指定して、システム化状況の点数を算定する",
          ],
          Then: "システム化状況の点数は 18 点になる",
        },
      ],
    },
    () => {
      const systemization = createSystemizationWithSystemPercent(60, { usesDataAnalysis: true, usesDataLinkage: true });

      expect(calculateSystemizationScore(systemization)).toBe(18);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["同値分割"],
      steps: [
        {
          When: [
            "システムの割合 40%、データ分析の利用あり、データ連携の利用なしを指定して、システム化状況の点数を算定する",
          ],
          Then: "システム化状況の点数は 8 点になる",
        },
      ],
    },
    () => {
      const systemization = createSystemizationWithSystemPercent(40, { usesDataAnalysis: true });

      expect(calculateSystemizationScore(systemization)).toBe(8);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          When: [
            "システムの割合 100%、データ分析の利用あり、データ連携の利用ありを指定して、システム化状況の点数を算定する",
          ],
          Then: "システム化状況の点数は 30 点になる",
        },
      ],
    },
    () => {
      const systemization = createSystemizationWithSystemPercent(100, {
        usesDataAnalysis: true,
        usesDataLinkage: true,
      });

      expect(calculateSystemizationScore(systemization)).toBe(30);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          When: ["システムの割合 0%を指定して、システム化状況の点数を算定する"],
          Then: "システム化状況の点数は 0 点になる",
        },
      ],
    },
    () => {
      expect(calculateSystemizationScore(createSystemizationWithSystemPercent(0))).toBe(0);
    },
  );
});
