import { afterEach, beforeEach, describe, expect } from "vitest";
import { defineCase } from "../src/test/testCase";
import { MASTER_SEED_A, MASTER_TABLE_NAMES } from "./test/masterSeedFixtures";
import { MasterSeedSandbox } from "./test/masterSeedSandbox";

let sandbox: MasterSeedSandbox;

beforeEach(() => {
  sandbox = new MasterSeedSandbox();
  sandbox.prepare();
});

afterEach(() => {
  sandbox.remove();
});

describe("[シナリオテスト]診断マスターの追加分を投入する", () => {
  defineCase(
    {
      steps: [
        {
          Given: "投入先の診断マスターに行が無いとき",
          When: ["投入コマンドを `--apply` なしで実行する"],
          Then: "終了コードは 0 で、追加する件数としてビジネス 3 件、固有プロセス 8 件、間接業務 2 件が表示される",
        },
        {
          When: ["投入コマンドを `--apply` で実行する"],
          Then: "「診断マスターの差分を投入しました」が表示され、投入先の診断マスターのビジネスは「テストベーカリー」「テスト金属加工」「テストボード製造」になる",
        },
        {
          When: ["投入コマンドを `--apply` なしで実行する"],
          Then: "すべてのテーブルの追加する件数が 0 件と表示される",
        },
        {
          When: ["投入コマンドを `--apply` で実行する"],
          Then: "「追加する行がないため、書き込みません」が表示される",
        },
      ],
    },
    () => {
      sandbox.writeMasterSeed(MASTER_SEED_A);

      const firstCheck = sandbox.runInsertMissing([]);
      expect(firstCheck.exitCode).toBe(0);
      expect(firstCheck.records).toContainEqual(
        expect.objectContaining({
          tables: expect.arrayContaining([
            expect.objectContaining({ table: "business", toInsert: 3 }),
            expect.objectContaining({ table: "process", toInsert: 8 }),
            expect.objectContaining({ table: "indirect_task", toInsert: 2 }),
          ]),
        }),
      );

      const firstApply = sandbox.runInsertMissing(["--apply"]);
      expect(firstApply.output).toContain("診断マスターの差分を投入しました");
      expect(
        sandbox
          .readRows()
          .business?.map((row) => row.name)
          .toSorted(),
      ).toStrictEqual(["テストベーカリー", "テスト金属加工", "テストボード製造"].toSorted());

      const secondCheck = sandbox.runInsertMissing([]);
      expect(secondCheck.records).toContainEqual(
        expect.objectContaining({
          tables: expect.arrayContaining(
            MASTER_TABLE_NAMES.map((table) => expect.objectContaining({ table, toInsert: 0 })),
          ),
        }),
      );

      const secondApply = sandbox.runInsertMissing(["--apply"]);
      expect(secondApply.output).toContain("追加する行がないため、書き込みません");
    },
  );
});

describe("[シナリオテスト]投入先との食い違いに気づく", () => {
  defineCase(
    {
      steps: [
        {
          Given: "投入先にテスト用の診断マスターがあるとき",
          When: [
            "診断マスターのファイルの「テストベーカリー」を「テストパン工房」に書き換える",
            "投入コマンドを `--apply` なしで実行する",
          ],
          Then: "ビジネスのテーブルの食い違う行として、名前の「テストパン工房」と「テストベーカリー」が出力され、終了コードは 1 になる",
        },
        {
          When: ["投入コマンドを `--apply` で実行する"],
          Then: "「主キーが同じで中身が違う行があるため、書き込まずに終了します」が出力され、投入先のビジネスの名前は「テストベーカリー」のままになる",
        },
      ],
    },
    () => {
      sandbox.applyMasterSeed(MASTER_SEED_A);

      sandbox.writeMasterSeed(MASTER_SEED_A.replace("テストベーカリー", "テストパン工房"));
      const checkResult = sandbox.runInsertMissing([]);
      expect(checkResult.records.filter((record) => record.table === "business")).toEqual([
        expect.objectContaining({ differences: { name: { seed: "テストパン工房", database: "テストベーカリー" } } }),
      ]);
      expect(checkResult.exitCode).toBe(1);

      const applyResult = sandbox.runInsertMissing(["--apply"]);
      expect(applyResult.output).toContain("主キーが同じで中身が違う行があるため、書き込まずに終了します");
      expect(sandbox.readRows().business).toContainEqual(
        expect.objectContaining({ id: "01900000-0000-7000-8000-000000000401", name: "テストベーカリー" }),
      );
    },
  );
});
