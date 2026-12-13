import { beforeEach, describe, expect } from "vitest";
import { createEmptyDiagnosisMasterDatabase } from "../../test/database";
import { defineCase } from "../../test/defineCase";
import { createTestId } from "../../test/testId";
import { D1IndirectTaskReader } from "./d1IndirectTaskReader";
import type { Database } from "./database";
import { indirectTask } from "./schema";

const DELETED_AT = "2026-12-01T00:00:00.000Z";

let db: Database;
let reader: D1IndirectTaskReader;

beforeEach(async () => {
  db = await createEmptyDiagnosisMasterDatabase();
  reader = new D1IndirectTaskReader(db);
});

describe("[本体:事業内容入力:間接部門]間接業務の取得", () => {
  const recordCases = [
    {
      given: "間接業務『経費精算』が登録されているとき",
      resultText: "取得した間接業務は、『経費精算』になる",
      expected: { id: createTestId(1), name: "経費精算" },
    },
    {
      given: "区分『お金』の間接業務『経費精算』が登録されているとき",
      resultText: "取得した間接業務『経費精算』の区分は、『お金』になる",
      expected: { name: "経費精算", category: "お金" },
    },
    {
      given: "確認する内容『立替の申請、承認、領収書の管理』の間接業務『経費精算』が登録されているとき",
      resultText: "取得した間接業務『経費精算』の確認する内容は、『立替の申請、承認、領収書の管理』になる",
      expected: { name: "経費精算", checkContent: "立替の申請、承認、領収書の管理" },
    },
    {
      given: "導入しやすさの順位 3 の間接業務『経費精算』が登録されているとき",
      resultText: "取得した間接業務『経費精算』の導入しやすさの順位は、3 になる",
      expected: { name: "経費精算", adoptionEaseRank: 3 },
    },
  ] as const;

  for (const row of recordCases) {
    defineCase(
      {
        種別: "インフラ結合テスト",
        正常異常: "正常系",
        steps: [{ Given: row.given, When: ["間接業務の一覧を取得する"], Then: row.resultText }],
      },
      async () => {
        await db.insert(indirectTask).values({
          id: createTestId(1),
          category: "お金",
          name: "経費精算",
          checkContent: "立替の申請、承認、領収書の管理",
          adoptionEaseRank: 3,
          displayOrder: 1,
        });

        const indirectTasks = await reader.listIndirectTasks();

        expect(indirectTasks).toMatchObject([row.expected]);
      },
    );
  }

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "間接業務『採用』と間接業務『給与計算』が登録され、間接業務『給与計算』が削除されているとき",
          When: ["間接業務の一覧を取得する"],
          Then: "取得した間接業務は『採用』だけになる",
        },
      ],
    },
    async () => {
      await db.insert(indirectTask).values([
        {
          id: createTestId(1),
          category: "人",
          name: "採用",
          checkContent: "応募受付、選考、候補者との連絡",
          adoptionEaseRank: 1,
          displayOrder: 1,
        },
        {
          id: createTestId(2),
          category: "人",
          name: "給与計算",
          checkContent: "勤怠の取り込み、計算、外部委託の範囲",
          adoptionEaseRank: 2,
          displayOrder: 2,
          deletedAt: DELETED_AT,
        },
      ]);

      const indirectTasks = await reader.listIndirectTasks();

      expect(indirectTasks.map((row) => row.name)).toEqual(["採用"]);
    },
  );

  defineCase(
    {
      種別: "インフラ結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given:
            "表示順 2・導入しやすさの順位 1 の間接業務『勤怠管理』と、表示順 1・導入しやすさの順位 2 の間接業務『採用』が登録されているとき",
          When: ["間接業務の一覧を取得する"],
          Then: "取得した間接業務は『採用』『勤怠管理』の順になる",
        },
      ],
    },
    async () => {
      await db.insert(indirectTask).values([
        {
          id: createTestId(1),
          category: "人",
          name: "勤怠管理",
          checkContent: "希望収集、シフト、勤怠の集計",
          adoptionEaseRank: 1,
          displayOrder: 2,
        },
        {
          id: createTestId(2),
          category: "人",
          name: "採用",
          checkContent: "応募受付、選考、候補者との連絡",
          adoptionEaseRank: 2,
          displayOrder: 1,
        },
      ]);

      const indirectTasks = await reader.listIndirectTasks();

      expect(indirectTasks.map((row) => row.name)).toEqual(["採用", "勤怠管理"]);
    },
  );
});
