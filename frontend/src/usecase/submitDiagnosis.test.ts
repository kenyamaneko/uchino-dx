import type { DiagnoseResponse } from "@uchino-dx/api-contract";
import { afterEach, beforeEach, describe, expect, vi } from "vitest";
import { ApiRequestError } from "../domain/apiError";
import { createInitialDraft } from "../domain/draft";
import { defineCase } from "../test/defineCase";
import { createFakeDiagnosisApi } from "../test/fakeDiagnosisApi";
import { submitDiagnosis } from "./submitDiagnosis";

const draft = { ...createInitialDraft(), businessId: "biz-metal", strengths: ["短納期", "", ""] };
const tasks = { processes: [], indirectTasks: [] };
const diagnoseResponse: DiagnoseResponse = {
  valueCreationResults: [
    {
      processId: "process-estimate",
      coreness: 3,
      systemization: { score: 0, systemPercent: 0, usesDataAnalysis: false, usesDataLinkage: false },
      isProposalTarget: true,
    },
  ],
  laborSavingResults: [],
  indirectTaskResults: [],
  proposals: [],
  noProposalReasons: [],
  utilizationIdeas: [],
  hasExcludedCandidatesOrIdeas: false,
};

const GIVEN_DIAGNOSED = "診断結果が、価値創出の固有プロセス『見積・納期回答』のコア度3になるとき";
const GIVEN_LINKS_READ = "固有プロセス『図面を確認する』から『見積』へのプロセスのつながりを AI が読み取れるとき";
const GIVEN_LINKS_FAIL = "プロセスのつながりの読み取りのときだけ AI が利用できないとき";
const GIVEN_DIAGNOSED_LINKS_FAIL =
  "診断結果が、価値創出の固有プロセス『見積・納期回答』のコア度3になり、プロセスのつながりの読み取りのときだけ AI が利用できないとき";
const GIVEN_DIAGNOSE_FAIL = "診断の送信時に AI が利用できないとき";
const WHEN_SUBMIT = "ビジネス『金属加工』を選んだ入力で、診断を送信する";
const THEN_RESPONSE = "診断結果は、価値創出の固有プロセス『見積・納期回答』のコア度3になる";

function buildApiReadingLinks() {
  return createFakeDiagnosisApi({
    diagnose: async () => diagnoseResponse,
    readProcessLinks: async () => [{ fromProcessId: "図面を確認する", toProcessId: "見積" }],
  });
}

function buildApiFailingToReadLinks() {
  return createFakeDiagnosisApi({
    diagnose: async () => diagnoseResponse,
    readProcessLinks: async () => {
      throw new ApiRequestError("ai_unavailable", "AIを使えません");
    },
  });
}

const responseCases = [
  {
    given: GIVEN_DIAGNOSED,
    outcome: "正常系",
    viewpoints: undefined,
    buildApi: () => buildApiReadingLinks(),
  },
  {
    given: GIVEN_DIAGNOSED_LINKS_FAIL,
    outcome: "異常系",
    viewpoints: ["外部依存の失敗"],
    buildApi: buildApiFailingToReadLinks,
  },
] as const;

describe("[本体:事業内容入力:診断の送信]診断とプロセスのつながりの読み取り", () => {
  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  for (const row of responseCases) {
    defineCase(
      {
        種別: "単体テスト",
        正常異常: row.outcome,
        観点: row.viewpoints,
        steps: [{ Given: row.given, When: [WHEN_SUBMIT], Then: THEN_RESPONSE }],
      },
      async () => {
        const submitted = await submitDiagnosis({ api: row.buildApi(), draft, tasks });
        expect(submitted.response).toEqual(diagnoseResponse);
      },
    );
  }

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: GIVEN_LINKS_READ,
          When: [WHEN_SUBMIT],
          Then: "プロセスのつながりは、『図面を確認する』から『見積』の1件になる",
        },
      ],
    },
    async () => {
      const submitted = await submitDiagnosis({ api: buildApiReadingLinks(), draft, tasks });
      expect(submitted.links).toEqual([{ fromProcessId: "図面を確認する", toProcessId: "見積" }]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: GIVEN_LINKS_FAIL,
          When: [WHEN_SUBMIT],
          Then: "プロセスのつながりは未取得になる",
        },
      ],
    },
    async () => {
      const submitted = await submitDiagnosis({ api: buildApiFailingToReadLinks(), draft, tasks });
      expect(submitted.links).toBeNull();
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: GIVEN_DIAGNOSE_FAIL,
          When: [WHEN_SUBMIT],
          Then: "AI が利用できないことを示すエラーになる",
        },
      ],
    },
    async () => {
      const api = createFakeDiagnosisApi({
        diagnose: async () => {
          throw new ApiRequestError("ai_unavailable", "AIを使えません");
        },
      });
      await expect(submitDiagnosis({ api, draft, tasks })).rejects.toMatchObject({ code: "ai_unavailable" });
    },
  );
});
