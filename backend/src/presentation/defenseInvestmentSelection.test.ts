import type { DiagnoseRequest } from "@uchino-dx/api-contract";
import { afterEach, beforeEach, describe, expect, vi } from "vitest";
import { mockAi } from "../test/aiMock";
import { MASTER_B_IDS, prepareDiagnosisMasterB } from "../test/diagnosisMasterB";
import { buildDiagnoseRequest, buildIndirectTaskAnswer, buildLaborSavingAnswer } from "../test/diagnosisRequests";
import { defineCase } from "../test/testCase";
import { requestDiagnosis } from "../test/workerApi";

const { materialOrder, dailyReport, stockCount } = MASTER_B_IDS.process;
const { invoicing, attendance } = MASTER_B_IDS.indirectTask;

beforeEach(async () => {
  await prepareDiagnosisMasterB();
  mockAi();
});

afterEach(() => {
  vi.restoreAllMocks();
});

async function readDefenseTargetNames(answers: Partial<DiagnoseRequest>): Promise<string[]> {
  const { proposals } = await requestDiagnosis(buildDiagnoseRequest(answers));
  return proposals.filter((proposal) => proposal.kind === "defenseInvestment").map((proposal) => proposal.target.name);
}

describe("[診断]守りの投資の対象の選定", () => {
  defineCase(
    {
      steps: [
        {
          When: [
            "診断送信 API に、どれも困りごとがある「材料を発注する」(専任 2 人、システムの割合 80%)、「日報を書く」(専任 1 人)、「請求書発行」(兼任 3 人、時間配分 50%) を指定して呼び出す",
          ],
          Then: "守りの投資の提案は、順に「請求書発行」「日報を書く」「材料を発注する」になる",
        },
      ],
    },
    async () => {
      const names = await readDefenseTargetNames({
        laborSavingProcesses: [
          buildLaborSavingAnswer(materialOrder, { dedicatedCount: 2, systemPercent: 80 }),
          buildLaborSavingAnswer(dailyReport, { dedicatedCount: 1 }),
        ],
        indirectTasks: [buildIndirectTaskAnswer(invoicing, { concurrentCount: 3, concurrentTimeSharePercent: 50 })],
      });

      expect(names).toEqual(["請求書発行", "日報を書く", "材料を発注する"]);
    },
  );

  defineCase(
    {
      steps: [
        {
          When: [
            "診断送信 API に、どれも困りごとがある「材料を発注する」(専任 4 人)、「日報を書く」(専任 3 人)、「在庫を数える」(専任 2 人)、「請求書発行」(専任 1 人) を指定して呼び出す",
          ],
          Then: "守りの投資の提案は、順に「材料を発注する」「日報を書く」「在庫を数える」の 3 件になる",
        },
      ],
    },
    async () => {
      const names = await readDefenseTargetNames({
        laborSavingProcesses: [
          buildLaborSavingAnswer(materialOrder, { dedicatedCount: 4 }),
          buildLaborSavingAnswer(dailyReport, { dedicatedCount: 3 }),
          buildLaborSavingAnswer(stockCount, { dedicatedCount: 2 }),
        ],
        indirectTasks: [buildIndirectTaskAnswer(invoicing, { dedicatedCount: 1 })],
      });

      expect(names).toEqual(["材料を発注する", "日報を書く", "在庫を数える"]);
    },
  );

  defineCase(
    {
      steps: [
        {
          When: [
            "診断送信 API に、どちらも困りごとがある「材料を発注する」(専任 1 人、システムの割合 70%) と「請求書発行」(兼任 3 人、時間配分 10%) を指定して呼び出す",
          ],
          Then: "守りの投資の提案は、順に「請求書発行」「材料を発注する」になる",
        },
      ],
    },
    async () => {
      const names = await readDefenseTargetNames({
        laborSavingProcesses: [buildLaborSavingAnswer(materialOrder, { dedicatedCount: 1, systemPercent: 70 })],
        indirectTasks: [buildIndirectTaskAnswer(invoicing, { concurrentCount: 3, concurrentTimeSharePercent: 10 })],
      });

      expect(names).toEqual(["請求書発行", "材料を発注する"]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "導入しやすさの順位が、「勤怠管理」は 1、「請求書発行」は 2 のとき",
          When: [
            "診断送信 API に、どちらも困りごとがある「請求書発行」(専任 1 人)、「勤怠管理」(専任 1 人) の順の回答を指定して呼び出す",
          ],
          Then: "守りの投資の提案は、順に「勤怠管理」「請求書発行」になる",
        },
      ],
    },
    async () => {
      const names = await readDefenseTargetNames({
        indirectTasks: [
          buildIndirectTaskAnswer(invoicing, { dedicatedCount: 1 }),
          buildIndirectTaskAnswer(attendance, { dedicatedCount: 1 }),
        ],
      });

      expect(names).toEqual(["勤怠管理", "請求書発行"]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "診断マスターの表示順が、「材料を発注する」「日報を書く」の順のとき",
          When: [
            "診断送信 API に、どちらも困りごとがある「日報を書く」(専任 1 人)、「材料を発注する」(専任 1 人) の順の回答を指定して呼び出す",
          ],
          Then: "守りの投資の提案は、順に「材料を発注する」「日報を書く」になる",
        },
      ],
    },
    async () => {
      const names = await readDefenseTargetNames({
        laborSavingProcesses: [
          buildLaborSavingAnswer(dailyReport, { dedicatedCount: 1 }),
          buildLaborSavingAnswer(materialOrder, { dedicatedCount: 1 }),
        ],
      });

      expect(names).toEqual(["材料を発注する", "日報を書く"]);
    },
  );

  defineCase(
    {
      steps: [
        {
          When: ["診断送信 API に、困りごとがない「材料を発注する」(専任 1 人) を指定して呼び出す"],
          Then: "守りの投資の提案は 0 件になる",
        },
      ],
    },
    async () => {
      const names = await readDefenseTargetNames({
        laborSavingProcesses: [buildLaborSavingAnswer(materialOrder, { hasIssue: false, dedicatedCount: 1 })],
      });

      expect(names).toEqual([]);
    },
  );

  defineCase(
    {
      steps: [
        {
          When: ["診断送信 API に、困りごとがある「材料を発注する」(専任も兼任も空欄) を指定して呼び出す"],
          Then: "守りの投資の提案は 0 件になる",
        },
      ],
    },
    async () => {
      const names = await readDefenseTargetNames({
        laborSavingProcesses: [buildLaborSavingAnswer(materialOrder)],
      });

      expect(names).toEqual([]);
    },
  );

  defineCase(
    {
      steps: [
        {
          When: [
            "診断送信 API に、困りごとがある「材料を発注する」(専任 1 人、兼任 1 人、時間配分は空欄) を指定して呼び出す",
          ],
          Then: "守りの投資の提案は 0 件になる",
        },
      ],
    },
    async () => {
      const names = await readDefenseTargetNames({
        laborSavingProcesses: [buildLaborSavingAnswer(materialOrder, { dedicatedCount: 1, concurrentCount: 1 })],
      });

      expect(names).toEqual([]);
    },
  );

  defineCase(
    {
      steps: [
        {
          When: [
            "診断送信 API に、困りごとがある「材料を発注する」(専任 1 人、システムの割合 100%) を指定して呼び出す",
          ],
          Then: "守りの投資の提案は 0 件になる",
        },
      ],
    },
    async () => {
      const names = await readDefenseTargetNames({
        laborSavingProcesses: [buildLaborSavingAnswer(materialOrder, { dedicatedCount: 1, systemPercent: 100 })],
      });

      expect(names).toEqual([]);
    },
  );

  defineCase(
    {
      steps: [
        {
          When: ["診断送信 API に、困りごとがある「材料を発注する」(専任 1 人、システムの割合 90%) を指定して呼び出す"],
          Then: "守りの投資の提案は「材料を発注する」の 1 件になる",
        },
      ],
    },
    async () => {
      const names = await readDefenseTargetNames({
        laborSavingProcesses: [buildLaborSavingAnswer(materialOrder, { dedicatedCount: 1, systemPercent: 90 })],
      });

      expect(names).toEqual(["材料を発注する"]);
    },
  );

  defineCase(
    {
      steps: [
        {
          When: [
            "診断送信 API に、困りごとがある「材料を発注する」(専任 1 人、兼任 0 人、時間配分は空欄) を指定して呼び出す",
          ],
          Then: "守りの投資の提案は「材料を発注する」の 1 件になる",
        },
      ],
    },
    async () => {
      const names = await readDefenseTargetNames({
        laborSavingProcesses: [buildLaborSavingAnswer(materialOrder, { dedicatedCount: 1, concurrentCount: 0 })],
      });

      expect(names).toEqual(["材料を発注する"]);
    },
  );
});
