import { afterEach, beforeEach, describe, expect } from "vitest";
import { defineCase } from "../src/test/testCase";
import {
  CONSTRUCTION_INDUSTRY_IN_DATABASE_SQL,
  CONSTRUCTION_INDUSTRY_IN_FILE_SQL,
  createExpenseTaskSql,
  MASTER_SEED_A,
  MASTER_TABLE_NAMES,
} from "./test/masterSeedFixtures";
import { MasterSeedSandbox } from "./test/masterSeedSandbox";

let sandbox: MasterSeedSandbox;

beforeEach(() => {
  sandbox = new MasterSeedSandbox();
  sandbox.prepare();
});

afterEach(() => {
  sandbox.remove();
});

describe("[クリティカルテスト]投入先のデータを確認時と拒否時に書き換えない", () => {
  defineCase(
    {
      steps: [
        {
          Given: "投入先の診断マスターに行が無いとき",
          When: ["投入コマンドを `--apply` なしで実行する"],
          Then: "投入先の診断マスターの行は、すべて実行の前と同じになる",
        },
      ],
    },
    () => {
      sandbox.writeMasterSeed(MASTER_SEED_A);
      const rowsBefore = sandbox.readRows();

      const result = sandbox.runInsertMissing([]);

      expect(sandbox.readRows()).toStrictEqual(rowsBefore);
      expect(result.exitCode).toBe(0);
    },
  );

  const rejectedCases = [
    {
      Given:
        "投入先にテスト用の診断マスターがあり、ファイルに、投入先に無い間接業務「経費精算」と、投入先と名前が違う「テストベーカリー」の行があるとき",
      When: "投入コマンドを `--apply` で実行する",
      Then: "投入先の診断マスターの行は、すべて実行の前と同じになる",
      databaseSql: MASTER_SEED_A,
      fileSql: MASTER_SEED_A.replace("テストベーカリー", "テストパン工房") + createExpenseTaskSql(3),
      reason: "主キーが同じで中身が違う行があるため、書き込まずに終了します",
    },
    {
      Given:
        "投入先にテスト用の診断マスターがあり、ファイルに、導入しやすさの順位が 4 で、順位に欠けができる間接業務「経費精算」があるとき",
      When: "投入コマンドを `--apply` で実行する",
      Then: "投入先の診断マスターの行は、すべて実行の前と同じになる",
      databaseSql: MASTER_SEED_A,
      fileSql: MASTER_SEED_A + createExpenseTaskSql(4),
      reason: "追加後の診断マスターがバリデーションに通りません",
    },
    {
      Given: "投入先だけに業種「建設業」があり、ファイルに ID が別の業種「建設業」があるとき",
      When: "投入コマンドを `--apply` で実行する",
      Then: "投入先の診断マスターの行は、すべて実行の前と同じになる",
      databaseSql: MASTER_SEED_A + CONSTRUCTION_INDUSTRY_IN_DATABASE_SQL,
      fileSql: MASTER_SEED_A + CONSTRUCTION_INDUSTRY_IN_FILE_SQL,
      reason: "制約に違反する行があり、診断マスターの状態を作れなかった",
    },
    {
      Given:
        "投入先にテスト用の診断マスターがあり、ファイルに、投入先に無い間接業務「経費精算」と `DELETE FROM indirect_product;` があるとき",
      When: "投入コマンドを `--apply` で実行する",
      Then: "投入先の診断マスターの行は、すべて実行の前と同じになる",
      databaseSql: MASTER_SEED_A,
      fileSql: `${MASTER_SEED_A}${createExpenseTaskSql(3)}DELETE FROM indirect_product;\n`,
      reason: "診断マスターに INSERT 文でない文がある",
    },
  ];

  for (const { Given, When, Then, databaseSql, fileSql, reason } of rejectedCases) {
    defineCase({ steps: [{ Given, When: [When], Then }] }, () => {
      sandbox.applyMasterSeed(databaseSql);
      sandbox.writeMasterSeed(fileSql);
      const rowsBefore = sandbox.readRows();

      const result = sandbox.runInsertMissing(["--apply"]);

      expect(sandbox.readRows()).toStrictEqual(rowsBefore);
      expect(result.exitCode).toBeGreaterThan(0);
      expect(result.output).toContain(reason);
    });
  }
});

describe("[クリティカルテスト]投入先の既存の行を変更も削除もしない", () => {
  defineCase(
    {
      steps: [
        {
          Given:
            "投入先にテスト用の診断マスターと投入先だけの業種「建設業」があり、ファイルに、投入先に無い間接業務「経費精算」があるとき",
          When: ["投入コマンドを `--apply` で実行する"],
          Then: "実行の前からあった投入先の行は、すべて同じ内容で残る",
        },
      ],
    },
    () => {
      sandbox.applyMasterSeed(MASTER_SEED_A + CONSTRUCTION_INDUSTRY_IN_DATABASE_SQL);
      sandbox.writeMasterSeed(MASTER_SEED_A + createExpenseTaskSql(3));
      const rowsBefore = sandbox.readRows();

      const result = sandbox.runInsertMissing(["--apply"]);

      const rowsAfter = sandbox.readRows();
      expect(rowsAfter).toStrictEqual(
        Object.fromEntries(Object.entries(rowsBefore).map(([table, rows]) => [table, expect.arrayContaining(rows)])),
      );
      expect(result.exitCode).toBe(0);
      expect(rowsAfter.indirect_task).toContainEqual(expect.objectContaining({ name: "経費精算" }));
    },
  );
});

describe("[クリティカルテスト]不可分なデータ更新の原子性", () => {
  defineCase(
    {
      steps: [
        {
          Given: "投入先の診断マスターに行が無く、間接部門向け製品の書き込みが失敗するとき",
          When: ["投入コマンドを `--apply` で実行する"],
          Then: "投入先の診断マスターは、すべてのテーブルが 0 件のままになる",
        },
      ],
    },
    () => {
      sandbox.writeMasterSeed(MASTER_SEED_A);
      sandbox.executeSql(
        "CREATE TRIGGER fail_insert BEFORE INSERT ON indirect_product BEGIN SELECT RAISE(ABORT, 'テストが止めた書き込み'); END;",
      );

      const result = sandbox.runInsertMissing(["--apply"]);

      expect(sandbox.readRows()).toStrictEqual(Object.fromEntries(MASTER_TABLE_NAMES.map((table) => [table, []])));
      expect(result.exitCode).toBeGreaterThan(0);
      expect(result.output).toContain("テストが止めた書き込み");
    },
  );
});
