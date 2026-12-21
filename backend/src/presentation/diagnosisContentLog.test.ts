import { API_PATHS } from "@uchino-dx/api-contract";
import { afterEach, beforeEach, describe, expect, vi } from "vitest";
import { mockAi } from "../test/aiMock";
import { MASTER_B_IDS, prepareDiagnosisMasterB } from "../test/diagnosisMasterB";
import {
  buildProcessLinksRequest,
  buildQuestionsRequest,
  SECRET_ANSWER,
  SECRET_DIAGNOSE_REQUEST,
} from "../test/diagnosisRequests";
import { recordLogs } from "../test/logRecorder";
import { defineCase } from "../test/testCase";
import { postApi } from "../test/workerApi";

const { materialOrder } = MASTER_B_IDS.process;
beforeEach(async () => {
  await prepareDiagnosisMasterB();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("[クリティカルテスト]サーバーのログに診断内容を残さない", () => {
  defineCase(
    {
      steps: [
        {
          Given: "AI が、強み「秘伝の味」と「早い納品」のうち「秘伝の味」の質問だけを作るとき",
          When: ["質問生成 API に、「製法を決める」と強み「秘伝の味」「早い納品」を指定して呼び出す"],
          Then: "Warn ログ「AI が質問を作れなかった固有プロセスと強みの組がある」が出力され、ログに「秘伝の味」「早い納品」が含まれない",
        },
      ],
    },
    async () => {
      mockAi({ questionStrengthNumbers: [1] });
      const logs = recordLogs();

      await postApi(API_PATHS.questions, buildQuestionsRequest(["秘伝の味", "早い納品"]));

      expect(logs.readWarnings()).toContain("AI が質問を作れなかった固有プロセスと強みの組がある");
      expect(logs.readAll()).not.toContain("秘伝の味");
      expect(logs.readAll()).not.toContain("早い納品");
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "AI が「材料を発注する」の製品Aを、登録の無い根拠URLだけで適合と判定して候補に挙げるとき",
          When: ["診断送信 API に、強み「秘伝の味」、回答「秘伝の仕込み」、困りごと「発注が漏れる」を指定して呼び出す"],
          Then: "Warn ログ「AI が挙げた候補製品または活用案が条件を満たさないため、診断結果から除いた」が出力され、ログに「秘伝の味」「秘伝の仕込み」「発注が漏れる」が含まれない",
        },
      ],
    },
    async () => {
      mockAi({
        processProductFits: {
          [materialOrder]: [
            { productId: MASTER_B_IDS.product.a, fit: "fits", evidenceUrls: ["https://example.com/evidence/x"] },
          ],
        },
        candidateProductIds: { [materialOrder]: [MASTER_B_IDS.product.a] },
      });
      const logs = recordLogs();

      await postApi(API_PATHS.diagnoses, SECRET_DIAGNOSE_REQUEST);

      expect(logs.readWarnings()).toContain(
        "AI が挙げた候補製品または活用案が条件を満たさないため、診断結果から除いた",
      );
      expect(logs.readAll()).not.toContain("秘伝の味");
      expect(logs.readAll()).not.toContain("秘伝の仕込み");
      expect(logs.readAll()).not.toContain("発注が漏れる");
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "AI を利用できないとき",
          When: ["診断送信 API に、強み「秘伝の味」、回答「秘伝の仕込み」、困りごと「発注が漏れる」を指定して呼び出す"],
          Then: "Error ログ「AI を呼び出せなかった」が出力され、ログに「秘伝の味」「秘伝の仕込み」「発注が漏れる」が含まれない",
        },
      ],
    },
    async () => {
      mockAi().makeUnavailable();
      const logs = recordLogs();

      await postApi(API_PATHS.diagnoses, SECRET_DIAGNOSE_REQUEST);

      expect(logs.readErrors()).toContain("AI を呼び出せなかった");
      expect(logs.readAll()).not.toContain("秘伝の味");
      expect(logs.readAll()).not.toContain("秘伝の仕込み");
      expect(logs.readAll()).not.toContain("発注が漏れる");
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "AI を利用できないとき",
          When: [
            "プロセスのつながりの読み取り API に、「製法を決める」の強み「秘伝の味」の回答「秘伝の仕込み」と「材料を発注する」を指定して呼び出す",
          ],
          Then: "Error ログ「AI を呼び出せなかった」が出力され、ログに「秘伝の味」「秘伝の仕込み」が含まれない",
        },
      ],
    },
    async () => {
      mockAi().makeUnavailable();
      const logs = recordLogs();

      await postApi(API_PATHS.processLinks, buildProcessLinksRequest(SECRET_ANSWER));

      expect(logs.readErrors()).toContain("AI を呼び出せなかった");
      expect(logs.readAll()).not.toContain("秘伝の味");
      expect(logs.readAll()).not.toContain("秘伝の仕込み");
    },
  );

  const unusableAnswerRows = [
    {
      given: "AI から使える回答を得られず、その回答が文章だけで、強み「秘伝の味」が含まれるとき",
      answerText: "秘伝の味",
    },
    {
      given: "AI から使える回答を得られず、その回答が質問の一覧になっておらず、強み「秘伝の味」が含まれるとき",
      answerText: JSON.stringify({ questions: "秘伝の味" }),
    },
  ];

  for (const row of unusableAnswerRows) {
    defineCase(
      {
        steps: [
          {
            Given: row.given,
            When: ["質問生成 API に、「製法を決める」と強み「秘伝の味」を指定して呼び出す"],
            Then: "Error ログ「AI の出力を検証できなかった」が出力され、ログに「秘伝の味」が含まれない",
          },
        ],
      },
      async () => {
        mockAi().answerWithText(row.answerText);
        const logs = recordLogs();

        await postApi(API_PATHS.questions, buildQuestionsRequest(["秘伝の味"]));

        expect(logs.readErrors()).toContain("AI の出力を検証できなかった");
        expect(logs.readAll()).not.toContain("秘伝の味");
      },
    );
  }
});
