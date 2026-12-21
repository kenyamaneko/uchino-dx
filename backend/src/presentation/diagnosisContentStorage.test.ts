import { API_PATHS } from "@uchino-dx/api-contract";
import { afterEach, beforeEach, describe, expect, vi } from "vitest";
import { mockAi } from "../test/aiMock";
import { readDatabaseTables } from "../test/database";
import { prepareDiagnosisMasterB } from "../test/diagnosisMasterB";
import {
  buildProcessLinksRequest,
  buildQuestionsRequest,
  SECRET_ANSWER,
  SECRET_DIAGNOSE_REQUEST,
} from "../test/diagnosisRequests";
import { defineCase } from "../test/testCase";
import { readUsageCounterStorage } from "../test/usageRecords";
import { postApi } from "../test/workerApi";

beforeEach(async () => {
  await prepareDiagnosisMasterB();
  mockAi();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

async function callAllAiOperations(): Promise<number[]> {
  const questions = await postApi(API_PATHS.questions, buildQuestionsRequest(["秘伝の味"]));
  const diagnosis = await postApi(API_PATHS.diagnoses, SECRET_DIAGNOSE_REQUEST);
  const processLinks = await postApi(API_PATHS.processLinks, buildProcessLinksRequest(SECRET_ANSWER));
  return [questions.status, diagnosis.status, processLinks.status];
}

describe("[クリティカルテスト]診断の回答と結果を保存しない", () => {
  defineCase(
    {
      steps: [
        {
          Given: "診断マスターに行があるとき",
          When: [
            "質問生成 API に、「製法を決める」と強み「秘伝の味」を指定して呼び出す",
            "診断送信 API に、強み「秘伝の味」、回答「秘伝の仕込み」、困りごと「発注が漏れる」を指定して呼び出す",
            "プロセスのつながりの読み取り API に、「製法を決める」の強み「秘伝の味」の回答「秘伝の仕込み」と「材料を発注する」を指定して呼び出す",
          ],
          Then: "診断マスターを保存するデータベースは、テーブルも行も、すべて呼び出しの前と同じになる",
        },
      ],
    },
    async () => {
      const tablesBefore = await readDatabaseTables();

      const statuses = await callAllAiOperations();

      expect(statuses).toEqual([200, 200, 200]);
      expect(await readDatabaseTables()).toEqual(tablesBefore);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "質問の生成・診断の送信・プロセスのつながりの読み取りを数えた記録が空のとき",
          When: [
            "質問生成 API に、「製法を決める」と強み「秘伝の味」を指定して呼び出す",
            "診断送信 API に、強み「秘伝の味」、回答「秘伝の仕込み」、困りごと「発注が漏れる」を指定して呼び出す",
            "プロセスのつながりの読み取り API に、「製法を決める」の強み「秘伝の味」の回答「秘伝の仕込み」と「材料を発注する」を指定して呼び出す",
          ],
          Then: "数えた記録は、呼び出した日の全体の回数 3 と、接続元ごとの回数 3 の 2 件だけになる",
        },
      ],
    },
    async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2099-12-11T12:00:00+09:00"));

      await callAllAiOperations();

      expect(await readUsageCounterStorage()).toEqual({
        tables: {
          daily_usage: [
            { day: "2099-12-11", scope: expect.stringMatching(/^client:[0-9a-f]{64}$/), count: 3 },
            { day: "2099-12-11", scope: "total", count: 3 },
          ],
        },
        keyValues: {},
      });
    },
  );
});
