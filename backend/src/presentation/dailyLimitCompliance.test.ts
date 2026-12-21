import { API_PATHS, type ApiErrorResponse } from "@uchino-dx/api-contract";
import { afterEach, beforeEach, describe, expect, vi } from "vitest";
import { mockAi } from "../test/aiMock";
import { prepareDiagnosisMasterB } from "../test/diagnosisMasterB";
import {
  buildDiagnoseRequest,
  buildProcessLinksRequest,
  buildQuestionsRequest,
  buildRecipeAnswer,
} from "../test/diagnosisRequests";
import { defineCase } from "../test/testCase";
import { type ApiCallOptions, postApi } from "../test/workerApi";

const FIRST_ANSWER = "毎朝、気温に合わせて水の量を変える";
const SECOND_ANSWER = "前の晩に材料を量っておく";
const FIRST_STRENGTH = "毎朝焼きたてを出せる";
const SECOND_STRENGTH = "注文の翌日に届けられる";
const FIRST_CLIENT = "203.0.113.1";
const SECOND_CLIENT = "203.0.113.2";

beforeEach(async () => {
  await prepareDiagnosisMasterB();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function mockAiWithoutProposalTargets() {
  return mockAi({ coreness: 1 });
}

function sendDiagnosis(text: string, options: ApiCallOptions): Promise<Response> {
  const request = buildDiagnoseRequest({ valueCreationProcesses: [buildRecipeAnswer({ text })] });
  return postApi(API_PATHS.diagnoses, request, options);
}

function sendQuestionGeneration(strength: string, options: ApiCallOptions): Promise<Response> {
  return postApi(API_PATHS.questions, buildQuestionsRequest([strength]), options);
}

function sendProcessLinksReading(text: string, options: ApiCallOptions): Promise<Response> {
  return postApi(API_PATHS.processLinks, buildProcessLinksRequest({ text }), options);
}

async function readError(response: Response) {
  const { error } = await response.json<ApiErrorResponse>();
  return { status: response.status, code: error.code };
}

describe("[クリティカルテスト]外部サービスの利用上限の遵守", () => {
  defineCase(
    {
      steps: [
        {
          Given: "全体の利用上限が 1 回のとき",
          When: [
            "診断送信 API に、接続元 `203.0.113.1`、「製法を決める」の自由記述の回答「毎朝、気温に合わせて水の量を変える」を指定して呼び出す",
            "診断送信 API に、接続元 `203.0.113.2`、「製法を決める」の自由記述の回答「前の晩に材料を量っておく」を指定して呼び出す",
          ],
          Then: "AI に届いた要求は、回答「毎朝、気温に合わせて水の量を変える」を含む採点の 1 件だけになる",
        },
      ],
    },
    async () => {
      const ai = mockAiWithoutProposalTargets();

      await sendDiagnosis(FIRST_ANSWER, { totalLimit: 1, clientAddress: FIRST_CLIENT });
      await sendDiagnosis(SECOND_ANSWER, { totalLimit: 1, clientAddress: SECOND_CLIENT });

      expect(ai.requests).toEqual([{ kind: "scores", content: expect.stringContaining(FIRST_ANSWER) }]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "全体の利用上限が 1 回のとき",
          When: [
            "質問生成 API に、接続元 `203.0.113.1`、「製法を決める」と強み「毎朝焼きたてを出せる」を指定して呼び出す",
            "質問生成 API に、接続元 `203.0.113.2`、「製法を決める」と強み「注文の翌日に届けられる」を指定して呼び出す",
          ],
          Then: "AI に届いた要求は、強み「毎朝焼きたてを出せる」を含む質問の生成の 1 件だけになる",
        },
      ],
    },
    async () => {
      const ai = mockAiWithoutProposalTargets();

      await sendQuestionGeneration(FIRST_STRENGTH, { totalLimit: 1, clientAddress: FIRST_CLIENT });
      await sendQuestionGeneration(SECOND_STRENGTH, { totalLimit: 1, clientAddress: SECOND_CLIENT });

      expect(ai.requests).toEqual([{ kind: "questions", content: expect.stringContaining(FIRST_STRENGTH) }]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "全体の利用上限が 1 回のとき",
          When: [
            "質問生成 API に、接続元 `203.0.113.1`、「製法を決める」と強み「毎朝焼きたてを出せる」を指定して呼び出す",
            "質問生成 API に、接続元 `203.0.113.2`、「製法を決める」と強み「注文の翌日に届けられる」を指定して呼び出す",
          ],
          Then: "2 回目の呼び出しの応答は、全体の利用上限に達したことを示すエラーになる",
        },
      ],
    },
    async () => {
      mockAiWithoutProposalTargets();

      await sendQuestionGeneration(FIRST_STRENGTH, { totalLimit: 1, clientAddress: FIRST_CLIENT });
      const second = await sendQuestionGeneration(SECOND_STRENGTH, { totalLimit: 1, clientAddress: SECOND_CLIENT });

      expect(await readError(second)).toEqual({ status: 429, code: "global_daily_limit_reached" });
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "全体の利用上限が 1 回のとき",
          When: [
            "プロセスのつながりの読み取り API に、接続元 `203.0.113.1`、「製法を決める」の回答「毎朝、気温に合わせて水の量を変える」と「材料を発注する」を指定して呼び出す",
            "プロセスのつながりの読み取り API に、接続元 `203.0.113.2`、「製法を決める」の回答「前の晩に材料を量っておく」と「材料を発注する」を指定して呼び出す",
          ],
          Then: "AI に届いた要求は、回答「毎朝、気温に合わせて水の量を変える」を含むプロセスのつながりの読み取りの 1 件だけになる",
        },
      ],
    },
    async () => {
      const ai = mockAiWithoutProposalTargets();

      await sendProcessLinksReading(FIRST_ANSWER, { totalLimit: 1, clientAddress: FIRST_CLIENT });
      await sendProcessLinksReading(SECOND_ANSWER, { totalLimit: 1, clientAddress: SECOND_CLIENT });

      expect(ai.requests).toEqual([{ kind: "links", content: expect.stringContaining(FIRST_ANSWER) }]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "全体の利用上限が 1 回のとき",
          When: [
            "プロセスのつながりの読み取り API に、接続元 `203.0.113.1`、「製法を決める」の回答「毎朝、気温に合わせて水の量を変える」と「材料を発注する」を指定して呼び出す",
            "プロセスのつながりの読み取り API に、接続元 `203.0.113.2`、「製法を決める」の回答「前の晩に材料を量っておく」と「材料を発注する」を指定して呼び出す",
          ],
          Then: "2 回目の呼び出しの応答は、全体の利用上限に達したことを示すエラーになる",
        },
      ],
    },
    async () => {
      mockAiWithoutProposalTargets();

      await sendProcessLinksReading(FIRST_ANSWER, { totalLimit: 1, clientAddress: FIRST_CLIENT });
      const second = await sendProcessLinksReading(SECOND_ANSWER, { totalLimit: 1, clientAddress: SECOND_CLIENT });

      expect(await readError(second)).toEqual({ status: 429, code: "global_daily_limit_reached" });
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "接続元ごとの利用上限が 1 回のとき",
          When: [
            "診断送信 API に、接続元 `203.0.113.1`、「製法を決める」の自由記述の回答「毎朝、気温に合わせて水の量を変える」を指定して呼び出す",
            "診断送信 API に、接続元 `203.0.113.1`、「製法を決める」の自由記述の回答「前の晩に材料を量っておく」を指定して呼び出す",
          ],
          Then: "AI に届いた要求は、回答「毎朝、気温に合わせて水の量を変える」を含む採点の 1 件だけになる",
        },
      ],
    },
    async () => {
      const ai = mockAiWithoutProposalTargets();

      await sendDiagnosis(FIRST_ANSWER, { perClientLimit: 1, clientAddress: FIRST_CLIENT });
      await sendDiagnosis(SECOND_ANSWER, { perClientLimit: 1, clientAddress: FIRST_CLIENT });

      expect(ai.requests).toEqual([{ kind: "scores", content: expect.stringContaining(FIRST_ANSWER) }]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "接続元ごとの利用上限が 1 回のとき",
          When: [
            "診断送信 API に、接続元 `203.0.113.1`、「製法を決める」の自由記述の回答「毎朝、気温に合わせて水の量を変える」を指定して呼び出す",
            "診断送信 API に、接続元 `203.0.113.1`、「製法を決める」の自由記述の回答「前の晩に材料を量っておく」を指定して呼び出す",
          ],
          Then: "2 回目の呼び出しの応答は、接続元ごとの利用上限に達したことを示すエラーになる",
        },
      ],
    },
    async () => {
      mockAiWithoutProposalTargets();

      await sendDiagnosis(FIRST_ANSWER, { perClientLimit: 1, clientAddress: FIRST_CLIENT });
      const second = await sendDiagnosis(SECOND_ANSWER, { perClientLimit: 1, clientAddress: FIRST_CLIENT });

      expect(await readError(second)).toEqual({ status: 429, code: "client_daily_limit_reached" });
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "全体の利用上限が 1 回のとき",
          When: [
            "質問生成 API に、「製法を決める」と強み「毎朝焼きたてを出せる」を指定して呼び出す",
            "診断送信 API に、「製法を決める」の自由記述の回答「前の晩に材料を量っておく」を指定して呼び出す",
          ],
          Then: "AI に届いた要求は、強み「毎朝焼きたてを出せる」を含む質問の生成の 1 件だけになる",
        },
      ],
    },
    async () => {
      const ai = mockAiWithoutProposalTargets();

      await sendQuestionGeneration(FIRST_STRENGTH, { totalLimit: 1 });
      await sendDiagnosis(SECOND_ANSWER, { totalLimit: 1 });

      expect(ai.requests).toEqual([{ kind: "questions", content: expect.stringContaining(FIRST_STRENGTH) }]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "全体の利用上限が 1 回のとき",
          When: [
            "診断送信 API に、「製法を決める」の自由記述の回答「毎朝、気温に合わせて水の量を変える」を指定した呼び出しを、同時に 2 件行う",
          ],
          Then: "AI に届いた要求は、回答「毎朝、気温に合わせて水の量を変える」を含む採点の 1 件だけになる",
        },
      ],
    },
    async () => {
      const ai = mockAiWithoutProposalTargets();

      await Promise.all([
        sendDiagnosis(FIRST_ANSWER, { totalLimit: 1 }),
        sendDiagnosis(FIRST_ANSWER, { totalLimit: 1 }),
      ]);

      expect(ai.requests).toEqual([{ kind: "scores", content: expect.stringContaining(FIRST_ANSWER) }]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "全体の利用上限が 1 回で、AI を利用できないとき",
          When: [
            "診断送信 API に、「製法を決める」の自由記述の回答「毎朝、気温に合わせて水の量を変える」を指定して呼び出す",
            "AI を利用できるようにする",
            "診断送信 API に、「製法を決める」の自由記述の回答「前の晩に材料を量っておく」を指定して呼び出す",
          ],
          Then: "AI に、回答「前の晩に材料を量っておく」を含む要求は届かない",
        },
      ],
    },
    async () => {
      const ai = mockAiWithoutProposalTargets();
      ai.makeUnavailable();

      await sendDiagnosis(FIRST_ANSWER, { totalLimit: 1 });
      ai.makeAvailable();
      await sendDiagnosis(SECOND_ANSWER, { totalLimit: 1 });

      expect(ai.requests.filter((request) => request.content.includes(SECOND_ANSWER))).toEqual([]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "全体の利用上限が 1 回のとき",
          When: [
            "日本時間 2099-12-11 の 08:59 に、診断送信 API に、「製法を決める」の自由記述の回答「毎朝、気温に合わせて水の量を変える」を指定して呼び出す",
            "同じ日の 09:00 に、診断送信 API に、「製法を決める」の自由記述の回答「前の晩に材料を量っておく」を指定して呼び出す",
          ],
          Then: "AI に、回答「前の晩に材料を量っておく」を含む要求は届かない",
        },
      ],
    },
    async () => {
      const ai = mockAiWithoutProposalTargets();
      vi.useFakeTimers({ toFake: ["Date"] });

      vi.setSystemTime(new Date("2099-12-11T08:59:00+09:00"));
      await sendDiagnosis(FIRST_ANSWER, { totalLimit: 1 });
      vi.setSystemTime(new Date("2099-12-11T09:00:00+09:00"));
      await sendDiagnosis(SECOND_ANSWER, { totalLimit: 1 });

      expect(ai.requests.filter((request) => request.content.includes(SECOND_ANSWER))).toEqual([]);
    },
  );
});
