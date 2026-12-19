import { beforeEach, describe, expect } from "vitest";
import { AiUnavailableError, DailyLimitReachedError, InvalidDiagnosisRequestError } from "../domain/errors";
import { createSystemizationWithSystemPercent } from "../test/answerFixtures";
import { defineCase } from "../test/defineCase";
import { createDiagnosisHarness, createValueCreationAnswer, MASTER_IDS } from "../test/diagnosisHarness";
import type { ReadProcessLinksInput } from "./readProcessLinks";

let harness: ReturnType<typeof createDiagnosisHarness>;

const CLIENT = "203.0.113.1";

function readProcessLinks(input: ReadProcessLinksInput) {
  return harness.readProcessLinks(input, CLIENT);
}

beforeEach(() => {
  harness = createDiagnosisHarness();
});

const laborSavingProcess = {
  processId: MASTER_IDS.accountingProcess,
  systemization: createSystemizationWithSystemPercent(20),
};

describe("[本体:IT導入提案:診断の実行]プロセスのつながりの読み取り", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "AI が、起点が固有プロセス『接客する』、終点が固有プロセス『経理処理をする』のつながりを 1 組返すとき",
          When: [
            "価値創出の固有プロセス『接客する』と省力化の固有プロセス『経理処理をする』を回答として指定して、プロセスのつながりを読み取る",
          ],
          Then: "起点『接客する』、終点『経理処理をする』のつながりが 1 組返る",
        },
      ],
    },
    async () => {
      const link = { fromProcessId: MASTER_IDS.serviceProcess, toProcessId: MASTER_IDS.accountingProcess };
      harness.processLinkReader.links = [link];

      const links = await readProcessLinks({
        businessId: MASTER_IDS.business,
        valueCreationProcesses: [createValueCreationAnswer(MASTER_IDS.serviceProcess)],
        laborSavingProcesses: [laborSavingProcess],
      });

      expect(links).toEqual([link]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["境界値", "件数・有無"],
      steps: [
        {
          Given: "AI が、起点が固有プロセス『接客する』、終点が固有プロセス『経理処理をする』のつながりを 1 組返すとき",
          When: ["価値創出の固有プロセス『接客する』だけを回答として指定して、プロセスのつながりを読み取る"],
          Then: "つながりが 1 組も返らない",
        },
      ],
    },
    async () => {
      harness.processLinkReader.links = [
        { fromProcessId: MASTER_IDS.serviceProcess, toProcessId: MASTER_IDS.accountingProcess },
      ];

      const links = await readProcessLinks({
        businessId: MASTER_IDS.business,
        valueCreationProcesses: [createValueCreationAnswer(MASTER_IDS.serviceProcess)],
        laborSavingProcesses: [],
      });

      expect(links).toEqual([]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["同値分割"],
      steps: [
        {
          Given: "固有プロセス『経理処理をする』が、省力化の固有プロセスとして登録されているとき",
          When: ["固有プロセス『経理処理をする』を価値創出の回答として指定して、プロセスのつながりを読み取る"],
          Then: "診断の対象にない固有プロセスが指定されたことを示すエラーになる",
        },
      ],
    },
    async () => {
      const attempt = readProcessLinks({
        businessId: MASTER_IDS.business,
        valueCreationProcesses: [createValueCreationAnswer(MASTER_IDS.accountingProcess)],
        laborSavingProcesses: [],
      });

      await expect(attempt).rejects.toThrow(InvalidDiagnosisRequestError);
      await expect(attempt).rejects.toThrow("診断の対象にない");
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗", "回復確認"],
      steps: [
        {
          Given: "AI を呼び出せないとき",
          When: [
            "価値創出の固有プロセス『接客する』と省力化の固有プロセス『経理処理をする』を回答として指定して、プロセスのつながりを読み取る",
          ],
          Then: "AI が利用できないことを示すエラーになる",
        },
        {
          Given:
            "AI を呼び出せて、起点が固有プロセス『接客する』、終点が固有プロセス『経理処理をする』のつながりを 1 組返すとき",
          When: [
            "価値創出の固有プロセス『接客する』と省力化の固有プロセス『経理処理をする』を回答として指定して、プロセスのつながりを読み取る",
          ],
          Then: "起点『接客する』、終点『経理処理をする』のつながりが 1 組返る",
        },
      ],
    },
    async () => {
      const input = {
        businessId: MASTER_IDS.business,
        valueCreationProcesses: [createValueCreationAnswer(MASTER_IDS.serviceProcess)],
        laborSavingProcesses: [laborSavingProcess],
      };
      harness.processLinkReader.failure = new AiUnavailableError("接続できない");
      await expect(readProcessLinks(input)).rejects.toThrow(AiUnavailableError);

      harness.processLinkReader.failure = undefined;
      harness.processLinkReader.links = [
        { fromProcessId: MASTER_IDS.serviceProcess, toProcessId: MASTER_IDS.accountingProcess },
      ];
      await expect(readProcessLinks(input)).resolves.toEqual([
        { fromProcessId: MASTER_IDS.serviceProcess, toProcessId: MASTER_IDS.accountingProcess },
      ]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["境界値"],
      steps: [
        {
          Given: "その日の AI を呼ぶ操作の回数が、全体の利用上限に達しているとき",
          When: [
            "価値創出の固有プロセス『接客する』と省力化の固有プロセス『経理処理をする』を回答として指定して、プロセスのつながりを読み取る",
          ],
          Then: "全体の利用上限に達したエラーになる",
        },
      ],
    },
    async () => {
      harness.consumeAiOperation.failure = new DailyLimitReachedError("total");

      const attempt = readProcessLinks({
        businessId: MASTER_IDS.business,
        valueCreationProcesses: [createValueCreationAnswer(MASTER_IDS.serviceProcess)],
        laborSavingProcesses: [laborSavingProcess],
      });

      await expect(attempt).rejects.toThrow(DailyLimitReachedError);
      await expect(attempt).rejects.toMatchObject({ scope: "total" });
    },
  );

  const NO_ANSWERS_WHEN =
    "価値創出の固有プロセスの回答も省力化の固有プロセスの回答も指定せず、プロセスのつながりを読み取る";
  const GLOBAL_LIMIT_REACHED = "その日の AI を呼ぶ操作の回数が、全体の利用上限に達しているとき";

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: "AI が、起点が固有プロセス『接客する』、終点が固有プロセス『経理処理をする』のつながりを 1 組返すとき",
          When: [NO_ANSWERS_WHEN],
          Then: "つながりが 1 組も返らない",
        },
      ],
    },
    async () => {
      harness.processLinkReader.links = [
        { fromProcessId: MASTER_IDS.serviceProcess, toProcessId: MASTER_IDS.accountingProcess },
      ];

      const links = await readProcessLinks({
        businessId: MASTER_IDS.business,
        valueCreationProcesses: [],
        laborSavingProcesses: [],
      });

      expect(links).toEqual([]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: GLOBAL_LIMIT_REACHED,
          When: [NO_ANSWERS_WHEN],
          Then: "つながりが 1 組も返らない",
        },
      ],
    },
    async () => {
      harness.consumeAiOperation.failure = new DailyLimitReachedError("total");

      const links = await readProcessLinks({
        businessId: MASTER_IDS.business,
        valueCreationProcesses: [],
        laborSavingProcesses: [],
      });

      expect(links).toEqual([]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["境界値", "件数・有無"],
      steps: [
        {
          Given: GLOBAL_LIMIT_REACHED,
          When: ["価値創出の固有プロセス『接客する』だけを回答として指定して、プロセスのつながりを読み取る"],
          Then: "つながりが 1 組も返らない",
        },
      ],
    },
    async () => {
      harness.consumeAiOperation.failure = new DailyLimitReachedError("total");

      const links = await readProcessLinks({
        businessId: MASTER_IDS.business,
        valueCreationProcesses: [createValueCreationAnswer(MASTER_IDS.serviceProcess)],
        laborSavingProcesses: [],
      });

      expect(links).toEqual([]);
    },
  );
});
