import { reset, runInDurableObject } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect } from "vitest";
import { defineCase } from "../../test/defineCase";
import { DurableObjectAiUsageCounter } from "./durableObjectAiUsageCounter";

const COUNTER_OBJECT_NAME = "ai-usage";
const TODAY = "2099-12-11";
const TOMORROW = "2099-12-12";
const CLIENT = "203.0.113.1";
const OTHER_CLIENT = "203.0.113.2";
const HASH_KEY = "test-hash-key";
const LIMITS = { total: 10, perClient: 2 };
const CLIENT_HASH = "9b467898f7cf0e7ff85e997af17a39b2816279b8e755a4a0365f5ed465630197";

let counter: DurableObjectAiUsageCounter;

beforeEach(async () => {
  await reset();
  counter = new DurableObjectAiUsageCounter(env.AI_USAGE_COUNTER, HASH_KEY);
});

function describeOperation(clientAddress: string, day = TODAY): string {
  return `接続元『${clientAddress}』の操作を、日付『${day}』で数える`;
}

const PER_CLIENT_2 = "接続元ごとの利用上限が 2 回のとき";
const READ_STORED = "保存されている内容を取得する";
const HASH_KEY_IS_TEST = `接続元のアドレスをハッシュにする鍵が『${HASH_KEY}』のとき`;

async function readStoredRows() {
  const stub = env.AI_USAGE_COUNTER.getByName(COUNTER_OBJECT_NAME);
  return runInDurableObject(stub, (_instance, state) =>
    state.storage.sql
      .exec<{ day: string; scope: string; count: number }>(
        "SELECT day, scope, count FROM daily_usage ORDER BY day, scope",
      )
      .toArray(),
  );
}

describe("[本体:診断の利用上限]AI を呼ぶ操作の回数の上限", () => {
  const TOTAL_3 = "全体の利用上限が 3 回のとき";
  const TOTAL_3_LIMITS = { total: 3, perClient: 2 };
  const THREE_CLIENTS: [string, ...string[]] = [
    describeOperation("203.0.113.1"),
    describeOperation("203.0.113.2"),
    describeOperation("203.0.113.3"),
  ];

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          Given: PER_CLIENT_2,
          When: [describeOperation(CLIENT), describeOperation(CLIENT)],
          Then: "2 回の操作はどちらも許可される",
        },
      ],
    },
    async () => {
      const first = await counter.consumeAiOperation(TODAY, CLIENT, LIMITS);
      const second = await counter.consumeAiOperation(TODAY, CLIENT, LIMITS);

      expect([first, second]).toEqual([{ isAllowed: true }, { isAllowed: true }]);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "異常系",
      観点: ["境界値"],
      steps: [
        {
          Given: PER_CLIENT_2,
          When: [describeOperation(CLIENT), describeOperation(CLIENT), describeOperation(CLIENT)],
          Then: "3 回目の操作は、接続元ごとの利用上限に達したことを示す結果で断られる",
        },
      ],
    },
    async () => {
      await counter.consumeAiOperation(TODAY, CLIENT, LIMITS);
      await counter.consumeAiOperation(TODAY, CLIENT, LIMITS);

      const third = await counter.consumeAiOperation(TODAY, CLIENT, LIMITS);

      expect(third).toEqual({ isAllowed: false, reachedScope: "client" });
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "異常系",
      steps: [
        {
          Given: PER_CLIENT_2,
          When: [
            describeOperation(CLIENT),
            describeOperation(CLIENT),
            describeOperation(CLIENT),
            describeOperation(OTHER_CLIENT),
          ],
          Then: "接続元『203.0.113.2』の操作は許可される",
        },
      ],
    },
    async () => {
      await counter.consumeAiOperation(TODAY, CLIENT, LIMITS);
      await counter.consumeAiOperation(TODAY, CLIENT, LIMITS);
      await counter.consumeAiOperation(TODAY, CLIENT, LIMITS);

      const otherClient = await counter.consumeAiOperation(TODAY, OTHER_CLIENT, LIMITS);

      expect(otherClient).toEqual({ isAllowed: true });
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          Given: TOTAL_3,
          When: THREE_CLIENTS,
          Then: "3 回の操作はすべて許可される",
        },
      ],
    },
    async () => {
      const results = [
        await counter.consumeAiOperation(TODAY, "203.0.113.1", TOTAL_3_LIMITS),
        await counter.consumeAiOperation(TODAY, "203.0.113.2", TOTAL_3_LIMITS),
        await counter.consumeAiOperation(TODAY, "203.0.113.3", TOTAL_3_LIMITS),
      ];

      expect(results).toEqual([{ isAllowed: true }, { isAllowed: true }, { isAllowed: true }]);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "異常系",
      観点: ["境界値"],
      steps: [
        {
          Given: TOTAL_3,
          When: [...THREE_CLIENTS, describeOperation("203.0.113.4")],
          Then: "4 回目の操作は、全体の利用上限に達したことを示す結果で断られる",
        },
      ],
    },
    async () => {
      await counter.consumeAiOperation(TODAY, "203.0.113.1", TOTAL_3_LIMITS);
      await counter.consumeAiOperation(TODAY, "203.0.113.2", TOTAL_3_LIMITS);
      await counter.consumeAiOperation(TODAY, "203.0.113.3", TOTAL_3_LIMITS);

      const fourth = await counter.consumeAiOperation(TODAY, "203.0.113.4", TOTAL_3_LIMITS);

      expect(fourth).toEqual({ isAllowed: false, reachedScope: "total" });
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "異常系",
      観点: ["エッジケース"],
      steps: [
        {
          Given: "接続元ごとの利用上限が 3 回のとき",
          When: [`接続元『203.0.113.1』の操作を、日付『${TODAY}』で、同時に 10 件数える`],
          Then: "許可される操作は 3 件になる",
        },
      ],
    },
    async () => {
      const limits = { total: 100, perClient: 3 };

      const results = await Promise.all(
        Array.from({ length: 10 }, () => counter.consumeAiOperation(TODAY, CLIENT, limits)),
      );

      expect(results.filter((result) => result.isAllowed)).toHaveLength(3);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "異常系",
      観点: ["回復確認"],
      steps: [
        {
          Given: PER_CLIENT_2,
          When: [describeOperation(CLIENT), describeOperation(CLIENT), describeOperation(CLIENT)],
          Then: "3 回目の操作は、接続元ごとの利用上限に達したことを示す結果で断られる",
        },
        {
          When: [describeOperation(CLIENT, TOMORROW)],
          Then: `日付『${TOMORROW}』の操作は許可される`,
        },
      ],
    },
    async () => {
      await counter.consumeAiOperation(TODAY, CLIENT, LIMITS);
      await counter.consumeAiOperation(TODAY, CLIENT, LIMITS);
      const third = await counter.consumeAiOperation(TODAY, CLIENT, LIMITS);
      expect(third).toEqual({ isAllowed: false, reachedScope: "client" });

      const nextDay = await counter.consumeAiOperation(TOMORROW, CLIENT, LIMITS);

      expect(nextDay).toEqual({ isAllowed: true });
    },
  );
});

describe("[本体:診断の利用上限]AI を呼ぶ操作の回数の記録", () => {
  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: HASH_KEY_IS_TEST,
          When: [describeOperation(CLIENT), READ_STORED],
          Then: `保存されている記録は、日付『${TODAY}』の全体と、アドレス『${CLIENT}』のハッシュ『${CLIENT_HASH}』の接続元ごとの 2 件になる`,
        },
      ],
    },
    async () => {
      await counter.consumeAiOperation(TODAY, CLIENT, LIMITS);

      expect((await readStoredRows()).map(({ day, scope }) => ({ day, scope }))).toEqual([
        { day: TODAY, scope: `client:${CLIENT_HASH}` },
        { day: TODAY, scope: "total" },
      ]);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [describeOperation(CLIENT), READ_STORED],
          Then: "保存されている件数は、全体も接続元ごとも 1 になる",
        },
      ],
    },
    async () => {
      await counter.consumeAiOperation(TODAY, CLIENT, LIMITS);

      expect((await readStoredRows()).map((row) => row.count)).toEqual([1, 1]);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "異常系",
      steps: [
        {
          Given: "接続元ごとの利用上限が 1 回のとき",
          When: [describeOperation(CLIENT), describeOperation(CLIENT), READ_STORED],
          Then: "保存されている件数は、全体も接続元ごとも 1 になる",
        },
      ],
    },
    async () => {
      await counter.consumeAiOperation(TODAY, CLIENT, { total: 10, perClient: 1 });
      await counter.consumeAiOperation(TODAY, CLIENT, { total: 10, perClient: 1 });

      expect((await readStoredRows()).map((row) => row.count)).toEqual([1, 1]);
    },
  );

  const COUNT_TWO_TODAY_AND_ONE_TOMORROW = [
    describeOperation(CLIENT),
    describeOperation(CLIENT),
    describeOperation(CLIENT, TOMORROW),
    READ_STORED,
  ] as [string, ...string[]];

  async function countTwoTodayAndOneTomorrow() {
    await counter.consumeAiOperation(TODAY, CLIENT, LIMITS);
    await counter.consumeAiOperation(TODAY, CLIENT, LIMITS);
    await counter.consumeAiOperation(TOMORROW, CLIENT, LIMITS);
  }

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: PER_CLIENT_2,
          When: COUNT_TWO_TODAY_AND_ONE_TOMORROW,
          Then: `日付『${TODAY}』の保存されている件数は、全体も接続元ごとも 2 になる`,
        },
      ],
    },
    async () => {
      await countTwoTodayAndOneTomorrow();

      const todayRows = (await readStoredRows()).filter((row) => row.day === TODAY);

      expect(todayRows.map(({ scope, count }) => ({ scope, count }))).toEqual([
        { scope: `client:${CLIENT_HASH}`, count: 2 },
        { scope: "total", count: 2 },
      ]);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: PER_CLIENT_2,
          When: COUNT_TWO_TODAY_AND_ONE_TOMORROW,
          Then: `日付『${TOMORROW}』の保存されている件数は、全体も接続元ごとも 1 になる`,
        },
      ],
    },
    async () => {
      await countTwoTodayAndOneTomorrow();

      const tomorrowRows = (await readStoredRows()).filter((row) => row.day === TOMORROW);

      expect(tomorrowRows.map(({ scope, count }) => ({ scope, count }))).toEqual([
        { scope: `client:${CLIENT_HASH}`, count: 1 },
        { scope: "total", count: 1 },
      ]);
    },
  );
});

describe("[本体:診断の利用上限]利用上限の確認", () => {
  const describeCheck = (clientAddress: string, day = TODAY) =>
    `接続元『${clientAddress}』の利用上限を、日付『${day}』で確認する`;
  const NO_OPERATION_TOMORROW = `日付『${TOMORROW}』の AI を呼ぶ操作の回数が、全体も接続元ごとも 0 回のとき`;
  const NOT_REACHED = "確認の結果は、上限に達していないことを示す";
  const TOTAL_3_LIMITS = { total: 3, perClient: 2 };

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "異常系",
      観点: ["回復確認"],
      steps: [
        {
          Given: PER_CLIENT_2,
          When: [describeOperation(CLIENT), describeOperation(CLIENT), describeCheck(CLIENT)],
          Then: "確認の結果は、接続元ごとの利用上限に達したことを示す",
        },
        {
          Given: NO_OPERATION_TOMORROW,
          When: [describeCheck(CLIENT, TOMORROW)],
          Then: NOT_REACHED,
        },
      ],
    },
    async () => {
      await counter.consumeAiOperation(TODAY, CLIENT, LIMITS);
      await counter.consumeAiOperation(TODAY, CLIENT, LIMITS);
      const reached = await counter.checkAiOperationLimit(TODAY, CLIENT, LIMITS);
      expect(reached).toEqual({ isAllowed: false, reachedScope: "client" });

      const recovered = await counter.checkAiOperationLimit(TOMORROW, CLIENT, LIMITS);

      expect(recovered).toEqual({ isAllowed: true });
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "異常系",
      観点: ["回復確認"],
      steps: [
        {
          Given: "全体の利用上限が 3 回のとき",
          When: [
            describeOperation("203.0.113.1"),
            describeOperation("203.0.113.2"),
            describeOperation("203.0.113.3"),
            describeCheck("203.0.113.4"),
          ],
          Then: "確認の結果は、全体の利用上限に達したことを示す",
        },
        {
          Given: NO_OPERATION_TOMORROW,
          When: [describeCheck("203.0.113.4", TOMORROW)],
          Then: NOT_REACHED,
        },
      ],
    },
    async () => {
      await counter.consumeAiOperation(TODAY, "203.0.113.1", TOTAL_3_LIMITS);
      await counter.consumeAiOperation(TODAY, "203.0.113.2", TOTAL_3_LIMITS);
      await counter.consumeAiOperation(TODAY, "203.0.113.3", TOTAL_3_LIMITS);
      const reached = await counter.checkAiOperationLimit(TODAY, "203.0.113.4", TOTAL_3_LIMITS);
      expect(reached).toEqual({ isAllowed: false, reachedScope: "total" });

      const recovered = await counter.checkAiOperationLimit(TOMORROW, "203.0.113.4", TOTAL_3_LIMITS);

      expect(recovered).toEqual({ isAllowed: true });
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: PER_CLIENT_2,
          When: [
            describeOperation(CLIENT),
            describeCheck(CLIENT),
            describeCheck(CLIENT),
            describeCheck(CLIENT),
            READ_STORED,
          ],
          Then: "保存されている件数は、全体も接続元ごとも 1 になる",
        },
      ],
    },
    async () => {
      await counter.consumeAiOperation(TODAY, CLIENT, LIMITS);
      await counter.checkAiOperationLimit(TODAY, CLIENT, LIMITS);
      await counter.checkAiOperationLimit(TODAY, CLIENT, LIMITS);
      await counter.checkAiOperationLimit(TODAY, CLIENT, LIMITS);

      expect((await readStoredRows()).map(({ scope, count }) => ({ scope, count }))).toEqual([
        { scope: `client:${CLIENT_HASH}`, count: 1 },
        { scope: "total", count: 1 },
      ]);
    },
  );
});

describe("[本体:診断の利用上限]接続元アドレスのハッシュ化", () => {
  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: HASH_KEY_IS_TEST,
          When: [describeOperation(CLIENT), READ_STORED],
          Then: `保存されている接続元は、アドレス『${CLIENT}』のハッシュ『${CLIENT_HASH}』になる`,
        },
      ],
    },
    async () => {
      await counter.consumeAiOperation(TODAY, CLIENT, LIMITS);

      expect((await readStoredRows()).map((row) => row.scope).filter((scope) => scope !== "total")).toEqual([
        `client:${CLIENT_HASH}`,
      ]);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: `接続元ごとの利用上限が 2 回で、接続元のアドレスをハッシュにする鍵が『${HASH_KEY}』のとき`,
          When: [
            describeOperation(CLIENT),
            describeOperation(CLIENT),
            `接続元のアドレスをハッシュにする鍵を『other-hash-key』にして、${describeOperation(CLIENT)}`,
          ],
          Then: "操作は許可される",
        },
      ],
    },
    async () => {
      await counter.consumeAiOperation(TODAY, CLIENT, LIMITS);
      await counter.consumeAiOperation(TODAY, CLIENT, LIMITS);
      const otherKeyCounter = new DurableObjectAiUsageCounter(env.AI_USAGE_COUNTER, "other-hash-key");

      const result = await otherKeyCounter.consumeAiOperation(TODAY, CLIENT, LIMITS);

      expect(result).toEqual({ isAllowed: true });
    },
  );
});

describe("[本体:診断の利用上限]利用上限を数える日付の形式のバリデーション", () => {
  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "異常系",
      観点: ["エッジケース", "回復確認"],
      steps: [
        {
          When: [describeOperation(CLIENT, "2099/12/11")],
          Then: "日付の形式が YYYY-MM-DD ではないことを示すエラーになる",
        },
        {
          When: [describeOperation(CLIENT)],
          Then: `日付『${TODAY}』の操作は許可される`,
        },
      ],
    },
    async () => {
      await expect(counter.consumeAiOperation("2099/12/11", CLIENT, LIMITS)).rejects.toThrow(
        "日付の形式が YYYY-MM-DD ではない: 2099/12/11",
      );

      await expect(counter.consumeAiOperation(TODAY, CLIENT, LIMITS)).resolves.toEqual({ isAllowed: true });
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "異常系",
      観点: ["エッジケース", "回復確認"],
      steps: [
        {
          When: [describeOperation(CLIENT, "2099/12/11"), READ_STORED],
          Then: "保存されている記録は 0 件になる",
        },
        {
          Given: HASH_KEY_IS_TEST,
          When: [describeOperation(CLIENT), READ_STORED],
          Then: `保存されている記録は、日付『${TODAY}』の全体と、アドレス『${CLIENT}』のハッシュ『${CLIENT_HASH}』の接続元ごとの 2 件になる`,
        },
      ],
    },
    async () => {
      await counter.consumeAiOperation("2099/12/11", CLIENT, LIMITS).catch(() => undefined);
      expect(await readStoredRows()).toEqual([]);

      await counter.consumeAiOperation(TODAY, CLIENT, LIMITS);

      expect((await readStoredRows()).map(({ day, scope }) => ({ day, scope }))).toEqual([
        { day: TODAY, scope: `client:${CLIENT_HASH}` },
        { day: TODAY, scope: "total" },
      ]);
    },
  );
});
