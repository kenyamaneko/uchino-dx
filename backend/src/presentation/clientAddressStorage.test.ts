import { API_PATHS } from "@uchino-dx/api-contract";
import { afterEach, beforeEach, describe, expect, vi } from "vitest";
import { mockAi } from "../test/aiMock";
import { prepareDiagnosisMasterB } from "../test/diagnosisMasterB";
import { buildDiagnoseRequest, buildRecipeAnswer } from "../test/diagnosisRequests";
import { defineCase } from "../test/testCase";
import { readUsageCounterStorage } from "../test/usageRecords";
import { postApi } from "../test/workerApi";

beforeEach(async () => {
  await prepareDiagnosisMasterB();
  mockAi();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("[クリティカルテスト]接続元のアドレスをそのまま保存しない", () => {
  defineCase(
    {
      steps: [
        {
          Given: "質問の生成・診断の送信・プロセスのつながりの読み取りを数えた記録が空のとき",
          When: [
            "診断送信 API に、接続元のアドレス `203.0.113.7` と「製法を決める」の自由記述の回答を指定して呼び出す",
          ],
          Then: "接続元ごとの回数の記録は 1 件でき、記録のどの値にも `203.0.113.7` が含まれない",
        },
      ],
    },
    async () => {
      await postApi(API_PATHS.diagnoses, buildDiagnoseRequest({ valueCreationProcesses: [buildRecipeAnswer()] }), {
        clientAddress: "203.0.113.7",
      });

      const storage = await readUsageCounterStorage();
      const clientRecords = storage.tables.daily_usage?.filter((row) => String(row.scope).startsWith("client:"));
      expect(clientRecords).toHaveLength(1);
      expect(JSON.stringify(storage)).not.toContain("203.0.113.7");
    },
  );
});
