import { describe, expect } from "vitest";
import { defineCase } from "../test/defineCase";
import { judgeDailyLimit } from "./dailyLimit";

const LIMITS = { total: 3, perClient: 2 } as const;
const GIVEN_LIMITS = "全体の利用上限が 3 回で、接続元ごとの利用上限が 2 回のとき";

const judgeCases = [
  {
    usage: { total: 2, perClient: 0 },
    outcome: "正常系",
    viewpoints: ["境界値"],
    result: "判定の結果は、上限に達していないことを示す",
    expected: { isAllowed: true },
  },
  {
    usage: { total: 3, perClient: 0 },
    outcome: "異常系",
    viewpoints: ["境界値"],
    result: "判定の結果は、全体の利用上限に達したことを示す",
    expected: { isAllowed: false, reachedScope: "total" },
  },
  {
    usage: { total: 0, perClient: 1 },
    outcome: "正常系",
    viewpoints: ["境界値"],
    result: "判定の結果は、上限に達していないことを示す",
    expected: { isAllowed: true },
  },
  {
    usage: { total: 0, perClient: 2 },
    outcome: "異常系",
    viewpoints: ["境界値"],
    result: "判定の結果は、接続元ごとの利用上限に達したことを示す",
    expected: { isAllowed: false, reachedScope: "client" },
  },
  {
    usage: { total: 3, perClient: 2 },
    outcome: "異常系",
    viewpoints: [],
    result: "判定の結果は、全体の利用上限に達したことを示す",
    expected: { isAllowed: false, reachedScope: "total" },
  },
] as const;

describe("[本体:診断の利用上限]利用上限の判定", () => {
  for (const row of judgeCases) {
    defineCase(
      {
        種別: "単体テスト",
        正常異常: row.outcome,
        観点: row.viewpoints,
        steps: [
          {
            Given: GIVEN_LIMITS,
            When: [
              `全体の回数 ${row.usage.total} 回、接続元ごとの回数 ${row.usage.perClient} 回を指定して、利用上限を判定する`,
            ],
            Then: row.result,
          },
        ],
      },
      () => {
        expect(judgeDailyLimit(row.usage, LIMITS)).toEqual(row.expected);
      },
    );
  }
});
