import type { DiagnoseRequest } from "@uchino-dx/api-contract";
import { afterEach, beforeEach, describe, expect, vi } from "vitest";
import { type AiAnswers, mockAi } from "../test/aiMock";
import { MASTER_B_IDS, prepareDiagnosisMasterB } from "../test/diagnosisMasterB";
import { buildDiagnoseRequest, buildIndirectTaskAnswer, buildLaborSavingAnswer } from "../test/diagnosisRequests";
import { FITS_A, FITS_B, FITS_E } from "../test/masterBProductFits";
import { defineCase } from "../test/testCase";
import { requestDiagnosis } from "../test/workerApi";

const { a, b, e } = MASTER_B_IDS.product;
const { materialOrder, dailyReport, stockCount, onlineShipping } = MASTER_B_IDS.process;
const { invoicing } = MASTER_B_IDS.indirectTask;

const MATERIAL_ORDER_REQUEST = buildDiagnoseRequest({
  laborSavingProcesses: [
    buildLaborSavingAnswer(materialOrder, { workloadDegree: 50 }),
    buildLaborSavingAnswer(dailyReport, { hasIssue: false }),
  ],
});
const PRODUCT_A_PROPOSED_FOR_MATERIAL_ORDER = {
  processProductFits: {
    [materialOrder]: [FITS_A],
  },
  candidateProductIds: { [materialOrder]: [a] },
} as const;

beforeEach(async () => {
  await prepareDiagnosisMasterB();
});

afterEach(() => {
  vi.restoreAllMocks();
});

type AiIdea = NonNullable<AiAnswers["utilizationIdeas"]>[number];

async function readUtilizationIdeas(answers: AiAnswers, request: DiagnoseRequest) {
  mockAi(answers);
  const { utilizationIdeas } = await requestDiagnosis(request);
  return utilizationIdeas.map(({ productName, processName, idea }) => ({ productName, processName, idea }));
}

describe("[診断]活用案の選定", () => {
  defineCase(
    {
      steps: [
        {
          Given:
            "AI が、製品Aを適合と判定して候補に挙げ、製品Aを「日報を書く」に使う活用案「日々の記録に使う」を挙げるとき",
          When: [
            "診断送信 API に、販売形態「店舗」、困りごとがある「材料を発注する」(負担の度合い 50)、困りごとがない「日報を書く」を指定して呼び出す",
          ],
          Then: "活用案は、製品Aを「日報を書く」に使う「日々の記録に使う」の 1 件になる",
        },
      ],
    },
    async () => {
      const ideas = await readUtilizationIdeas(
        {
          ...PRODUCT_A_PROPOSED_FOR_MATERIAL_ORDER,
          utilizationIdeas: [{ productId: a, processId: dailyReport, idea: "日々の記録に使う" }],
        },
        MATERIAL_ORDER_REQUEST,
      );

      expect(ideas).toEqual([{ productName: "製品A", processName: "日報を書く", idea: "日々の記録に使う" }]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given:
            "AI が、製品Eを適合と判定して候補に挙げ、製品Eを「日報を書く」に使う活用案「日々の記録に使う」を挙げるとき",
          When: [
            "診断送信 API に、販売形態「店舗」、困りごとがある「請求書発行」(負担の度合い 50)、困りごとがない「日報を書く」を指定して呼び出す",
          ],
          Then: "活用案は、製品Eを「日報を書く」に使う「日々の記録に使う」の 1 件になる",
        },
      ],
    },
    async () => {
      const ideas = await readUtilizationIdeas(
        {
          indirectTaskProductFits: {
            [invoicing]: [FITS_E],
          },
          candidateProductIds: { [invoicing]: [e] },
          utilizationIdeas: [{ productId: e, processId: dailyReport, idea: "日々の記録に使う" }],
        },
        buildDiagnoseRequest({
          laborSavingProcesses: [buildLaborSavingAnswer(dailyReport, { hasIssue: false })],
          indirectTasks: [buildIndirectTaskAnswer(invoicing, { workloadDegree: 50 })],
        }),
      );

      expect(ideas).toEqual([{ productName: "製品E", processName: "日報を書く", idea: "日々の記録に使う" }]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given:
            "AI が、製品Aを適合と判定して候補に挙げ、製品Aをユーザーが選ばなかった「在庫を数える」に使う活用案「在庫の記録に使う」を挙げるとき",
          When: [
            "診断送信 API に、販売形態「店舗」、困りごとがある「材料を発注する」(負担の度合い 50)、困りごとがない「日報を書く」を指定して呼び出す",
          ],
          Then: "活用案は、製品Aを「在庫を数える」に使う「在庫の記録に使う」の 1 件になる",
        },
      ],
    },
    async () => {
      const ideas = await readUtilizationIdeas(
        {
          ...PRODUCT_A_PROPOSED_FOR_MATERIAL_ORDER,
          utilizationIdeas: [{ productId: a, processId: stockCount, idea: "在庫の記録に使う" }],
        },
        MATERIAL_ORDER_REQUEST,
      );

      expect(ideas).toEqual([{ productName: "製品A", processName: "在庫を数える", idea: "在庫の記録に使う" }]);
    },
  );

  const rowsWithoutIdea: readonly { given: string; idea: AiIdea; fits: AiAnswers["processProductFits"] }[] = [
    {
      given: "AI が、製品Aと製品Bを適合と判定し、製品Aだけを候補に挙げ、製品Bを「日報を書く」に使う活用案を挙げるとき",
      idea: { productId: b, processId: dailyReport, idea: "日々の記録に使う" },
      fits: {
        [materialOrder]: [FITS_A, FITS_B],
      },
    },
    {
      given: "AI が、製品Aを適合と判定して候補に挙げ、製品Aを提案の対象の「材料を発注する」に使う活用案を挙げるとき",
      idea: { productId: a, processId: materialOrder, idea: "発注の記録に使う" },
      fits: { [materialOrder]: [FITS_A] },
    },
    {
      given:
        "「通販の出荷を手配する」が販売形態「独自EC」だけに当てはまり、AI が、製品Aを適合と判定して候補に挙げ、製品Aをこの固有プロセスに使う活用案を挙げるとき",
      idea: { productId: a, processId: onlineShipping, idea: "出荷の記録に使う" },
      fits: { [materialOrder]: [FITS_A] },
    },
  ];

  for (const row of rowsWithoutIdea) {
    defineCase(
      {
        steps: [
          {
            Given: row.given,
            When: [
              "診断送信 API に、販売形態「店舗」、困りごとがある「材料を発注する」(負担の度合い 50)、困りごとがない「日報を書く」を指定して呼び出す",
            ],
            Then: "活用案は 0 件になる",
          },
        ],
      },
      async () => {
        const ideas = await readUtilizationIdeas(
          {
            ...PRODUCT_A_PROPOSED_FOR_MATERIAL_ORDER,
            processProductFits: row.fits,
            utilizationIdeas: [row.idea],
          },
          MATERIAL_ORDER_REQUEST,
        );

        expect(ideas).toEqual([]);
      },
    );
  }
});
