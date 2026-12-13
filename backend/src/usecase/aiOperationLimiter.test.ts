import { describe, expect } from "vitest";
import { DailyLimitReachedError } from "../domain/errors";
import { defineCase } from "../test/defineCase";
import { InMemoryAiUsageCounter } from "../test/fakeAi";
import { createConsumeAiOperation } from "./aiOperationLimiter";

const LIMITS = { total: 5, perClient: 2 } as const;
const CLIENT = "203.0.113.1";
const OTHER_CLIENT = "203.0.113.2";
const LAST_MOMENT_OF_DAY = new Date("2026-12-11T14:59:59.999Z");
const FIRST_MOMENT_OF_NEXT_DAY = new Date("2026-12-11T15:00:00.000Z");

function createLimiter(now: { current: Date }) {
  return createConsumeAiOperation({
    usageCounter: new InMemoryAiUsageCounter(),
    clock: { getCurrentTime: () => now.current },
    dailyLimits: LIMITS,
  });
}

async function consumeTimes(consume: (clientAddress: string) => Promise<void>, clientAddress: string, count: number) {
  for (let consumed = 0; consumed < count; consumed += 1) await consume(clientAddress);
}

describe("[本体:診断の利用上限]AI を呼ぶ操作の回数の上限", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["境界値"],
      steps: [
        {
          Given: "接続元ごとの利用上限が設定されているとき",
          When: [
            "接続元『203.0.113.1』の AI を呼ぶ操作を、接続元ごとの利用上限の回数だけ数える",
            "接続元『203.0.113.1』の AI を呼ぶ操作を数える",
          ],
          Then: "接続元ごとの利用上限に達したエラーになる",
        },
      ],
    },
    async () => {
      const consume = createLimiter({ current: LAST_MOMENT_OF_DAY });
      await consumeTimes(consume, CLIENT, LIMITS.perClient);

      const attempt = consume(CLIENT);

      await expect(attempt).rejects.toThrow(DailyLimitReachedError);
      await expect(attempt).rejects.toMatchObject({ scope: "client" });
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["境界値"],
      steps: [
        {
          Given: "全体の利用上限が設定されているとき",
          When: [
            "それぞれ異なる接続元の AI を呼ぶ操作を、全体の利用上限の回数だけ数える",
            "別の接続元『203.0.113.100』の AI を呼ぶ操作を数える",
          ],
          Then: "全体の利用上限に達したエラーになる",
        },
      ],
    },
    async () => {
      const consume = createLimiter({ current: LAST_MOMENT_OF_DAY });
      for (let client = 1; client <= LIMITS.total; client += 1) await consume(`203.0.113.${client}`);

      await expect(consume("203.0.113.100")).rejects.toMatchObject({ scope: "total" });
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          Given: "接続元ごとの利用上限が設定されているとき",
          When: [
            "接続元『203.0.113.1』の AI を呼ぶ操作を、接続元ごとの利用上限の回数だけ数える",
            "別の接続元『203.0.113.2』の AI を呼ぶ操作を数える",
          ],
          Then: "エラーにならず、操作を数えられる",
        },
      ],
    },
    async () => {
      const consume = createLimiter({ current: LAST_MOMENT_OF_DAY });
      await consumeTimes(consume, CLIENT, LIMITS.perClient);

      await expect(consume(OTHER_CLIENT)).resolves.toBeUndefined();
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["境界値", "回復確認"],
      steps: [
        {
          Given: "接続元ごとの利用上限が設定され、現在が日本時間 2026-12-11 23:59:59.999 のとき",
          When: [
            "接続元『203.0.113.1』の AI を呼ぶ操作を、接続元ごとの利用上限の回数だけ数える",
            "接続元『203.0.113.1』の AI を呼ぶ操作を数える",
          ],
          Then: "接続元ごとの利用上限に達したエラーになる",
        },
        {
          When: ["日本時間 2026-12-12 00:00:00.000 になるまで待つ", "接続元『203.0.113.1』の AI を呼ぶ操作を数える"],
          Then: "エラーにならず、操作を数えられる",
        },
      ],
    },
    async () => {
      const now = { current: LAST_MOMENT_OF_DAY };
      const consume = createLimiter(now);
      await consumeTimes(consume, CLIENT, LIMITS.perClient);
      await expect(consume(CLIENT)).rejects.toMatchObject({ scope: "client" });

      now.current = FIRST_MOMENT_OF_NEXT_DAY;

      await expect(consume(CLIENT)).resolves.toBeUndefined();
    },
  );
});
