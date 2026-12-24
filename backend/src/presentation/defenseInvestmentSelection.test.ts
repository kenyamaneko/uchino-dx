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
          Given:
            "AI が「材料を発注する」の困り度合いを 3 点、「日報を書く」の困り度合いを 2 点、「請求書発行」の困り度合いを 1 点と採点するとき",
          When: [
            "診断送信 API に、どれも困りごとがある「材料を発注する」(負担の度合い 10、システムの割合 90%)、「日報を書く」(負担の度合い 70、システムの割合 0%)、「請求書発行」(負担の度合い 100、システムの割合 0%) を指定して呼び出す",
          ],
          Then: "守りの投資の提案は、順に「日報を書く」、「材料を発注する」、「請求書発行」になる",
        },
      ],
    },
    async () => {
      mockAi({ issueDegrees: { [materialOrder]: 3, [dailyReport]: 2, [invoicing]: 1 } });

      const names = await readDefenseTargetNames({
        laborSavingProcesses: [
          buildLaborSavingAnswer(materialOrder, { workloadDegree: 10, systemPercent: 90 }),
          buildLaborSavingAnswer(dailyReport, { workloadDegree: 70, systemPercent: 0 }),
        ],
        indirectTasks: [buildIndirectTaskAnswer(invoicing, { workloadDegree: 100, systemPercent: 0 })],
      });

      expect(names).toEqual(["日報を書く", "材料を発注する", "請求書発行"]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "AI が「材料を発注する」、「日報を書く」、「請求書発行」の困り度合いを 2 点と採点するとき",
          When: [
            "診断送信 API に、どれも困りごとがある「材料を発注する」(負担の度合い 70、システムの割合 20%)、「日報を書く」(負担の度合い 90、システムの割合 60%)、「請求書発行」(負担の度合い 50、システムの割合 20%) を指定して呼び出す",
          ],
          Then: "守りの投資の提案は、順に「材料を発注する」、「請求書発行」、「日報を書く」になる",
        },
      ],
    },
    async () => {
      mockAi({ issueDegrees: { [materialOrder]: 2, [dailyReport]: 2, [invoicing]: 2 } });

      const names = await readDefenseTargetNames({
        laborSavingProcesses: [
          buildLaborSavingAnswer(materialOrder, { workloadDegree: 70, systemPercent: 20 }),
          buildLaborSavingAnswer(dailyReport, { workloadDegree: 90, systemPercent: 60 }),
        ],
        indirectTasks: [buildIndirectTaskAnswer(invoicing, { workloadDegree: 50, systemPercent: 20 })],
      });

      expect(names).toEqual(["材料を発注する", "請求書発行", "日報を書く"]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given:
            "AI が「材料を発注する」、「日報を書く」、「在庫を数える」、「請求書発行」の困り度合いを 2 点と採点するとき",
          When: [
            "診断送信 API に、どれも困りごとがある「材料を発注する」(負担の度合い 80、システムの割合 0%)、「日報を書く」(負担の度合い 60、システムの割合 0%)、「在庫を数える」(負担の度合い 40、システムの割合 0%)、「請求書発行」(負担の度合い 20、システムの割合 0%) を指定して呼び出す",
          ],
          Then: "守りの投資の提案は、順に「材料を発注する」、「日報を書く」、「在庫を数える」の 3 件になる",
        },
      ],
    },
    async () => {
      mockAi({ issueDegrees: { [materialOrder]: 2, [dailyReport]: 2, [stockCount]: 2, [invoicing]: 2 } });

      const names = await readDefenseTargetNames({
        laborSavingProcesses: [
          buildLaborSavingAnswer(materialOrder, { workloadDegree: 80, systemPercent: 0 }),
          buildLaborSavingAnswer(dailyReport, { workloadDegree: 60, systemPercent: 0 }),
          buildLaborSavingAnswer(stockCount, { workloadDegree: 40, systemPercent: 0 }),
        ],
        indirectTasks: [buildIndirectTaskAnswer(invoicing, { workloadDegree: 20, systemPercent: 0 })],
      });

      expect(names).toEqual(["材料を発注する", "日報を書く", "在庫を数える"]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "AI が「材料を発注する」、「請求書発行」の困り度合いを 2 点と採点するとき",
          When: [
            "診断送信 API に、どれも困りごとがある「材料を発注する」(負担の度合い 50、システムの割合 20%)、「請求書発行」(負担の度合い 50、システムの割合 20%) を指定して呼び出す",
          ],
          Then: "守りの投資の提案は、順に「請求書発行」、「材料を発注する」になる",
        },
      ],
    },
    async () => {
      mockAi({ issueDegrees: { [materialOrder]: 2, [invoicing]: 2 } });

      const names = await readDefenseTargetNames({
        laborSavingProcesses: [buildLaborSavingAnswer(materialOrder, { workloadDegree: 50, systemPercent: 20 })],
        indirectTasks: [buildIndirectTaskAnswer(invoicing, { workloadDegree: 50, systemPercent: 20 })],
      });

      expect(names).toEqual(["請求書発行", "材料を発注する"]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "AI が「材料を発注する」、「請求書発行」の困り度合いを 2 点と採点するとき",
          When: [
            "診断送信 API に、どれも困りごとがある「材料を発注する」(負担の度合い 55、システムの割合 20%)、「請求書発行」(負担の度合い 50、システムの割合 20%) を指定して呼び出す",
          ],
          Then: "守りの投資の提案は、順に「材料を発注する」、「請求書発行」になる",
        },
      ],
    },
    async () => {
      mockAi({ issueDegrees: { [materialOrder]: 2, [invoicing]: 2 } });

      const names = await readDefenseTargetNames({
        laborSavingProcesses: [buildLaborSavingAnswer(materialOrder, { workloadDegree: 55, systemPercent: 20 })],
        indirectTasks: [buildIndirectTaskAnswer(invoicing, { workloadDegree: 50, systemPercent: 20 })],
      });

      expect(names).toEqual(["材料を発注する", "請求書発行"]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given:
            "AI が「請求書発行」、「勤怠管理」の困り度合いを 2 点と採点し、導入しやすさの順位が「勤怠管理」は 1、「請求書発行」は 2 のとき",
          When: [
            "診断送信 API に、どれも困りごとがある「請求書発行」(負担の度合い 50、システムの割合 0%)、「勤怠管理」(負担の度合い 50、システムの割合 0%) の順の回答 を指定して呼び出す",
          ],
          Then: "守りの投資の提案は、順に「勤怠管理」、「請求書発行」になる",
        },
      ],
    },
    async () => {
      mockAi({ issueDegrees: { [invoicing]: 2, [attendance]: 2 } });

      const names = await readDefenseTargetNames({
        indirectTasks: [
          buildIndirectTaskAnswer(invoicing, { workloadDegree: 50, systemPercent: 0 }),
          buildIndirectTaskAnswer(attendance, { workloadDegree: 50, systemPercent: 0 }),
        ],
      });

      expect(names).toEqual(["勤怠管理", "請求書発行"]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given:
            "AI が「日報を書く」、「材料を発注する」の困り度合いを 2 点と採点し、診断マスターの表示順が「材料を発注する」「日報を書く」の順のとき",
          When: [
            "診断送信 API に、どれも困りごとがある「日報を書く」(負担の度合い 50、システムの割合 0%)、「材料を発注する」(負担の度合い 50、システムの割合 0%) の順の回答 を指定して呼び出す",
          ],
          Then: "守りの投資の提案は、順に「材料を発注する」、「日報を書く」になる",
        },
      ],
    },
    async () => {
      mockAi({ issueDegrees: { [dailyReport]: 2, [materialOrder]: 2 } });

      const names = await readDefenseTargetNames({
        laborSavingProcesses: [
          buildLaborSavingAnswer(dailyReport, { workloadDegree: 50, systemPercent: 0 }),
          buildLaborSavingAnswer(materialOrder, { workloadDegree: 50, systemPercent: 0 }),
        ],
      });

      expect(names).toEqual(["材料を発注する", "日報を書く"]);
    },
  );

  defineCase(
    {
      steps: [
        {
          When: [
            "診断送信 API に、困りごとがない「材料を発注する」(負担の度合い 50、システムの割合 0%) を指定して呼び出す",
          ],
          Then: "守りの投資の提案は 0 件になる",
        },
      ],
    },
    async () => {
      mockAi();

      const names = await readDefenseTargetNames({
        laborSavingProcesses: [
          buildLaborSavingAnswer(materialOrder, { workloadDegree: 50, systemPercent: 0, hasIssue: false }),
        ],
      });

      expect(names).toEqual([]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "AI が「材料を発注する」の困り度合いを 2 点と採点するとき",
          When: [
            "診断送信 API に、困りごとがある「材料を発注する」(負担の度合い 0、システムの割合 0%) を指定して呼び出す",
          ],
          Then: "守りの投資の提案は 0 件になる",
        },
      ],
    },
    async () => {
      mockAi({ issueDegrees: { [materialOrder]: 2 } });

      const names = await readDefenseTargetNames({
        laborSavingProcesses: [buildLaborSavingAnswer(materialOrder, { workloadDegree: 0, systemPercent: 0 })],
      });

      expect(names).toEqual([]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "AI が「材料を発注する」の困り度合いを 2 点と採点するとき",
          When: [
            "診断送信 API に、困りごとがある「材料を発注する」(負担の度合い 5、システムの割合 0%) を指定して呼び出す",
          ],
          Then: "守りの投資の提案は「材料を発注する」の 1 件になる",
        },
      ],
    },
    async () => {
      mockAi({ issueDegrees: { [materialOrder]: 2 } });

      const names = await readDefenseTargetNames({
        laborSavingProcesses: [buildLaborSavingAnswer(materialOrder, { workloadDegree: 5, systemPercent: 0 })],
      });

      expect(names).toEqual(["材料を発注する"]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "AI が「材料を発注する」の困り度合いを 2 点と採点するとき",
          When: [
            "診断送信 API に、困りごとがある「材料を発注する」(負担の度合い 50、システムの割合 100%) を指定して呼び出す",
          ],
          Then: "守りの投資の提案は 0 件になる",
        },
      ],
    },
    async () => {
      mockAi({ issueDegrees: { [materialOrder]: 2 } });

      const names = await readDefenseTargetNames({
        laborSavingProcesses: [buildLaborSavingAnswer(materialOrder, { workloadDegree: 50, systemPercent: 100 })],
      });

      expect(names).toEqual([]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "AI が「材料を発注する」の困り度合いを 2 点と採点するとき",
          When: [
            "診断送信 API に、困りごとがある「材料を発注する」(負担の度合い 50、システムの割合 90%) を指定して呼び出す",
          ],
          Then: "守りの投資の提案は「材料を発注する」の 1 件になる",
        },
      ],
    },
    async () => {
      mockAi({ issueDegrees: { [materialOrder]: 2 } });

      const names = await readDefenseTargetNames({
        laborSavingProcesses: [buildLaborSavingAnswer(materialOrder, { workloadDegree: 50, systemPercent: 90 })],
      });

      expect(names).toEqual(["材料を発注する"]);
    },
  );
});
