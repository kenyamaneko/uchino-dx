import type { DiagnoseRequest, NoProposalReason } from "@uchino-dx/api-contract";
import { afterEach, beforeEach, describe, expect, vi } from "vitest";
import { mockAi } from "../test/aiMock";
import { MASTER_B_IDS, prepareDiagnosisMasterB } from "../test/diagnosisMasterB";
import { buildDiagnoseRequest, buildLaborSavingAnswer, buildRecipeAnswer } from "../test/diagnosisRequests";
import { defineCase } from "../test/testCase";
import { requestDiagnosis } from "../test/workerApi";

const { materialOrder, dailyReport } = MASTER_B_IDS.process;

beforeEach(async () => {
  await prepareDiagnosisMasterB();
});

afterEach(() => {
  vi.restoreAllMocks();
});

async function readNoProposalReasons(answers: Partial<DiagnoseRequest>): Promise<readonly NoProposalReason[]> {
  const { noProposalReasons } = await requestDiagnosis(buildDiagnoseRequest(answers));
  return noProposalReasons;
}

describe("[診断]提案がない理由の判定", () => {
  defineCase(
    {
      steps: [
        {
          Given: "AI が「製法を決める」のコア度を 1 点と採点するとき",
          When: [
            "診断送信 API に、「製法を決める」の自由記述の回答と、困りごとがない「材料を発注する」を指定して呼び出す",
          ],
          Then: "提案がない理由は、順に「強みと関連するプロセスが見つからない」「困りごとのある業務がない」になる",
        },
      ],
    },
    async () => {
      mockAi({ coreness: 1 });

      const reasons = await readNoProposalReasons({
        valueCreationProcesses: [buildRecipeAnswer()],
        laborSavingProcesses: [buildLaborSavingAnswer(materialOrder, { hasIssue: false })],
      });

      expect(reasons).toEqual(["no_related_process", "no_labor_saving_issue"]);
    },
  );

  defineCase(
    {
      steps: [
        {
          When: [
            "診断送信 API に、価値創出の固有プロセスを含めず、困りごとがない「材料を発注する」だけを指定して呼び出す",
          ],
          Then: "提案がない理由は、順に「強みと関連するプロセスが見つからない」「困りごとのある業務がない」になる",
        },
      ],
    },
    async () => {
      mockAi();

      const reasons = await readNoProposalReasons({
        laborSavingProcesses: [buildLaborSavingAnswer(materialOrder, { hasIssue: false })],
      });

      expect(reasons).toEqual(["no_related_process", "no_labor_saving_issue"]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "AI が「製法を決める」のコア度を 1 点と採点するとき",
          When: [
            "診断送信 API に、「製法を決める」の自由記述の回答と、困りごとがある「材料を発注する」(専任 1 人、システムの割合 100%) を指定して呼び出す",
          ],
          Then: "提案がない理由は、順に「強みと関連するプロセスが見つからない」「システム化が十分に進んでいる」になる",
        },
      ],
    },
    async () => {
      mockAi({ coreness: 1 });

      const reasons = await readNoProposalReasons({
        valueCreationProcesses: [buildRecipeAnswer()],
        laborSavingProcesses: [buildLaborSavingAnswer(materialOrder, { dedicatedCount: 1, systemPercent: 100 })],
      });

      expect(reasons).toEqual(["no_related_process", "labor_saving_systemized"]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "AI が「製法を決める」のコア度を 1 点と採点するとき",
          When: [
            "診断送信 API に、「製法を決める」の自由記述の回答と、困りごとがある「材料を発注する」(専任も兼任も空欄) を指定して呼び出す",
          ],
          Then: "提案がない理由は、順に「強みと関連するプロセスが見つからない」「人数を計算できない」になる",
        },
      ],
    },
    async () => {
      mockAi({ coreness: 1 });

      const reasons = await readNoProposalReasons({
        valueCreationProcesses: [buildRecipeAnswer()],
        laborSavingProcesses: [buildLaborSavingAnswer(materialOrder)],
      });

      expect(reasons).toEqual(["no_related_process", "labor_saving_unmeasurable"]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "AI が「製法を決める」のコア度を 1 点と採点するとき",
          When: [
            "診断送信 API に、「製法を決める」の自由記述の回答と、困りごとがある「材料を発注する」(専任 0 人) を指定して呼び出す",
          ],
          Then: "提案がない理由は、順に「強みと関連するプロセスが見つからない」「システム化が十分に進んでいる」になる",
        },
      ],
    },
    async () => {
      mockAi({ coreness: 1 });

      const reasons = await readNoProposalReasons({
        valueCreationProcesses: [buildRecipeAnswer()],
        laborSavingProcesses: [buildLaborSavingAnswer(materialOrder, { dedicatedCount: 0 })],
      });

      expect(reasons).toEqual(["no_related_process", "labor_saving_systemized"]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "AI が「製法を決める」のコア度を 1 点と採点するとき",
          When: [
            "診断送信 API に、「製法を決める」の自由記述の回答と、どちらも困りごとがある「材料を発注する」(専任 1 人、システムの割合 100%) と「日報を書く」(専任も兼任も空欄) を指定して呼び出す",
          ],
          Then: "提案がない理由は、順に「強みと関連するプロセスが見つからない」「システム化が十分に進んでいる」「人数を計算できない」になる",
        },
      ],
    },
    async () => {
      mockAi({ coreness: 1 });

      const reasons = await readNoProposalReasons({
        valueCreationProcesses: [buildRecipeAnswer()],
        laborSavingProcesses: [
          buildLaborSavingAnswer(materialOrder, { dedicatedCount: 1, systemPercent: 100 }),
          buildLaborSavingAnswer(dailyReport),
        ],
      });

      expect(reasons).toEqual(["no_related_process", "labor_saving_systemized", "labor_saving_unmeasurable"]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "AI が「製法を決める」のコア度を 2 点と採点するとき",
          When: ["診断送信 API に、「製法を決める」の自由記述の回答だけを指定して呼び出す"],
          Then: "提案がない理由は空になる",
        },
      ],
    },
    async () => {
      mockAi({ coreness: 2 });

      const reasons = await readNoProposalReasons({ valueCreationProcesses: [buildRecipeAnswer()] });

      expect(reasons).toEqual([]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "AI が「製法を決める」のコア度を 1 点と採点するとき",
          When: [
            "診断送信 API に、「製法を決める」の自由記述の回答と、困りごとがある「材料を発注する」(専任 1 人) を指定して呼び出す",
          ],
          Then: "提案がない理由は空になる",
        },
      ],
    },
    async () => {
      mockAi({ coreness: 1 });

      const reasons = await readNoProposalReasons({
        valueCreationProcesses: [buildRecipeAnswer()],
        laborSavingProcesses: [buildLaborSavingAnswer(materialOrder, { dedicatedCount: 1 })],
      });

      expect(reasons).toEqual([]);
    },
  );
});
