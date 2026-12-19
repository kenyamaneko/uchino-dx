import { describe, expect } from "vitest";
import { createWorkload } from "../test/answerFixtures";
import { defineCase } from "../test/defineCase";
import { calculateWorkloadEquivalent } from "./workload";

describe("[本体:IT導入提案:診断の実行]専任換算人数の算定", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["同値分割"],
      steps: [
        {
          When: ["専任人数 2 人、兼任人数 3 人、時間配分 50%で、専任換算人数を算定する"],
          Then: "専任換算人数は 3.5 人になる",
        },
      ],
    },
    () => {
      const result = calculateWorkloadEquivalent(
        createWorkload({ dedicatedCount: 2, concurrentCount: 3, concurrentTimeSharePercent: 50 }),
        40,
      );

      expect(result?.fullTimeEquivalent).toBe(3.5);
    },
  );

  const fullTimeOnePersonCases = [
    {
      when: "専任人数が空欄、兼任人数 4 人、時間配分 25%で、専任換算人数を算定する",
      workload: createWorkload({ concurrentCount: 4, concurrentTimeSharePercent: 25 }),
    },
    {
      when: "専任人数 1 人、兼任人数が空欄で、専任換算人数を算定する",
      workload: createWorkload({ dedicatedCount: 1 }),
    },
    {
      when: "専任人数 1 人、兼任人数 0 人、時間配分が空欄で、専任換算人数を算定する",
      workload: createWorkload({ dedicatedCount: 1, concurrentCount: 0 }),
    },
  ] as const;

  for (const row of fullTimeOnePersonCases) {
    defineCase(
      {
        種別: "単体テスト",
        正常異常: "正常系",
        観点: ["エッジケース"],
        steps: [{ When: [row.when], Then: "専任換算人数は 1 人になる" }],
      },
      () => {
        expect(calculateWorkloadEquivalent(row.workload, 0)?.fullTimeEquivalent).toBe(1);
      },
    );
  }

  const unmeasurableCases = [
    {
      when: "専任人数も兼任人数も空欄で、専任換算人数を算定する",
      outcome: "正常系",
      viewpoints: ["件数・有無"],
      workload: createWorkload(),
    },
    {
      when: "専任人数 1 人、兼任人数 2 人、時間配分が空欄で、専任換算人数を算定する",
      outcome: "異常系",
      viewpoints: ["エッジケース"],
      workload: createWorkload({ dedicatedCount: 1, concurrentCount: 2 }),
    },
  ] as const;

  for (const row of unmeasurableCases) {
    defineCase(
      {
        種別: "単体テスト",
        正常異常: row.outcome,
        観点: row.viewpoints,
        steps: [{ When: [row.when], Then: "専任換算人数は算定されない" }],
      },
      () => {
        expect(calculateWorkloadEquivalent(row.workload, 0)).toBeUndefined();
      },
    );
  }
});

describe("[本体:IT導入提案:診断の実行]システム未導入分の専任換算人数の算定", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["同値分割"],
      steps: [
        {
          When: [
            "専任人数 2 人、兼任人数 3 人、時間配分 50%、システムの割合 40%で、システム未導入分の専任換算人数を算定する",
          ],
          Then: "システム未導入分の専任換算人数は 2.1 人になる",
        },
      ],
    },
    () => {
      const result = calculateWorkloadEquivalent(
        createWorkload({ dedicatedCount: 2, concurrentCount: 3, concurrentTimeSharePercent: 50 }),
        40,
      );

      expect(result?.notIntroducedFullTimeEquivalent).toBe(2.1);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          When: ["専任人数 2 人、システムの割合 100%で、システム未導入分の専任換算人数を算定する"],
          Then: "システム未導入分の専任換算人数は 0 人になる",
        },
      ],
    },
    () => {
      const result = calculateWorkloadEquivalent(createWorkload({ dedicatedCount: 2 }), 100);

      expect(result?.notIntroducedFullTimeEquivalent).toBe(0);
    },
  );
});
