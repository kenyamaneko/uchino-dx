import { API_PATHS } from "@uchino-dx/api-contract";
import { afterEach, beforeEach, describe, expect, vi } from "vitest";
import { mockAi } from "../test/aiMock";
import { prepareDiagnosisMasterB } from "../test/diagnosisMasterB";
import { buildDiagnoseRequest, buildRecipeAnswer } from "../test/diagnosisRequests";
import { defineCase } from "../test/testCase";
import { failClientCountWrites, readUsageCounterStorage } from "../test/usageRecords";
import { postApi } from "../test/workerApi";

beforeEach(async () => {
  await prepareDiagnosisMasterB();
  mockAi();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("[クリティカルテスト]不可分なデータ更新の原子性", () => {
  defineCase(
    {
      steps: [
        {
          Given:
            "質問の生成・診断の送信・プロセスのつながりの読み取りを数えた記録が空で、接続元ごとの回数の書き込みが失敗するとき",
          When: ["診断送信 API に、「製法を決める」の自由記述の回答だけを指定して呼び出す"],
          Then: "全体の回数の記録は無いままになる",
        },
      ],
    },
    async () => {
      await failClientCountWrites();

      await postApi(API_PATHS.diagnoses, buildDiagnoseRequest({ valueCreationProcesses: [buildRecipeAnswer()] }));

      const storage = await readUsageCounterStorage();
      expect(storage.tables.daily_usage?.filter((row) => row.scope === "total")).toEqual([]);
    },
  );
});
