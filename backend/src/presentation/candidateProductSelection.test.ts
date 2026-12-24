import type { DiagnoseRequest, Proposal } from "@uchino-dx/api-contract";
import { afterEach, beforeEach, describe, expect, vi } from "vitest";
import { type AiAnswers, mockAi } from "../test/aiMock";
import { MASTER_B_IDS, prepareDiagnosisMasterB } from "../test/diagnosisMasterB";
import { buildDiagnoseRequest, buildIndirectTaskAnswer, buildLaborSavingAnswer } from "../test/diagnosisRequests";
import { FITS_A, FITS_B, FITS_C, FITS_D, FITS_E } from "../test/masterBProductFits";
import { defineCase } from "../test/testCase";
import { requestDiagnosis } from "../test/workerApi";

const { a, b, c, d, e, f } = MASTER_B_IDS.product;
const { materialOrder } = MASTER_B_IDS.process;
const { invoicing } = MASTER_B_IDS.indirectTask;

const MATERIAL_ORDER_REQUEST = buildDiagnoseRequest({
  laborSavingProcesses: [buildLaborSavingAnswer(materialOrder, { workloadDegree: 50 })],
});
const INVOICING_REQUEST = buildDiagnoseRequest({
  indirectTasks: [buildIndirectTaskAnswer(invoicing, { workloadDegree: 50 })],
});

beforeEach(async () => {
  await prepareDiagnosisMasterB();
});

afterEach(() => {
  vi.restoreAllMocks();
});

async function readProposals(answers: AiAnswers, request: DiagnoseRequest): Promise<readonly Proposal[]> {
  mockAi(answers);
  const { proposals } = await requestDiagnosis(request);
  return proposals;
}

function listCandidateNames(proposals: readonly Proposal[], targetName: string): string[][] {
  return proposals
    .filter((proposal) => proposal.target.name === targetName)
    .map((proposal) => proposal.candidateProducts.map((candidate) => candidate.name));
}

describe("[診断]候補製品の選定", () => {
  defineCase(
    {
      steps: [
        {
          Given:
            "AI が、製品Aは適合する、製品Bは要件の一部だけを満たす、製品Cは適合しないと判定し、製品A、製品B、製品Cの順に候補に挙げるとき",
          When: ["診断送信 API に、困りごとがある「材料を発注する」(負担の度合い 50) を指定して呼び出す"],
          Then: "「材料を発注する」の提案の候補製品は、順に製品A (適合する) と製品B (要件の一部だけを満たす) になる",
        },
      ],
    },
    async () => {
      const proposals = await readProposals(
        {
          processProductFits: {
            [materialOrder]: [FITS_A, { ...FITS_B, fit: "partially_fits" }, { ...FITS_C, fit: "does_not_fit" }],
          },
          candidateProductIds: { [materialOrder]: [a, b, c] },
        },
        MATERIAL_ORDER_REQUEST,
      );

      const candidates = proposals
        .filter((proposal) => proposal.target.name === "材料を発注する")
        .map((proposal) => proposal.candidateProducts.map(({ name, fit }) => ({ name, fit })));
      expect(candidates).toEqual([
        [
          { name: "製品A", fit: "fits" },
          { name: "製品B", fit: "partially_fits" },
        ],
      ]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given:
            "AI が、製品Aを、登録済みの「https://example.com/evidence/a1」と登録の無い「https://example.com/evidence/x」を根拠に適合と判定し、候補に挙げるとき",
          When: ["診断送信 API に、困りごとがある「材料を発注する」(負担の度合い 50) を指定して呼び出す"],
          Then: "製品Aの根拠URLは「https://example.com/evidence/a1」だけになる",
        },
      ],
    },
    async () => {
      const proposals = await readProposals(
        {
          processProductFits: {
            [materialOrder]: [
              { ...FITS_A, evidenceUrls: ["https://example.com/evidence/a1", "https://example.com/evidence/x"] },
            ],
          },
          candidateProductIds: { [materialOrder]: [a] },
        },
        MATERIAL_ORDER_REQUEST,
      );

      const evidenceUrls = proposals
        .flatMap((proposal) => proposal.candidateProducts)
        .filter((candidate) => candidate.name === "製品A")
        .map((candidate) => candidate.evidenceUrls);
      expect(evidenceUrls).toEqual([["https://example.com/evidence/a1"]]);
    },
  );

  const rowsWithoutCandidate: readonly { given: string; answers: AiAnswers }[] = [
    {
      given: "AI が、製品Aを、登録の無い「https://example.com/evidence/x」だけを根拠に適合と判定し、候補に挙げるとき",
      answers: {
        processProductFits: {
          [materialOrder]: [{ ...FITS_A, evidenceUrls: ["https://example.com/evidence/x"] }],
        },
        candidateProductIds: { [materialOrder]: [a] },
      },
    },
    {
      given: "AI が、適合の判定を出していない製品Aを候補に挙げるとき",
      answers: { candidateProductIds: { [materialOrder]: [a] } },
    },
    {
      given:
        "AI が、間接部門向け製品の製品Eを、「https://example.com/evidence/e1」を根拠に適合と判定し、候補に挙げるとき",
      answers: {
        processProductFits: { [materialOrder]: [FITS_E] },
        candidateProductIds: { [materialOrder]: [e] },
      },
    },
    {
      given:
        "AI が、ほかのビジネスのビジネス別製品の製品Fを、「https://example.com/evidence/f」を根拠に適合と判定し、候補に挙げるとき",
      answers: {
        processProductFits: {
          [materialOrder]: [{ productId: f, fit: "fits", evidenceUrls: ["https://example.com/evidence/f"] }],
        },
        candidateProductIds: { [materialOrder]: [f] },
      },
    },
    {
      given:
        "AI が、製品Aを、ほかのビジネスに登録した「https://example.com/evidence/a-other」だけを根拠に適合と判定し、候補に挙げるとき",
      answers: {
        processProductFits: {
          [materialOrder]: [{ ...FITS_A, evidenceUrls: ["https://example.com/evidence/a-other"] }],
        },
        candidateProductIds: { [materialOrder]: [a] },
      },
    },
  ];

  for (const row of rowsWithoutCandidate) {
    defineCase(
      {
        steps: [
          {
            Given: row.given,
            When: ["診断送信 API に、困りごとがある「材料を発注する」(負担の度合い 50) を指定して呼び出す"],
            Then: "「材料を発注する」の提案の候補製品は 0 件になる",
          },
        ],
      },
      async () => {
        const proposals = await readProposals(row.answers, MATERIAL_ORDER_REQUEST);

        expect(listCandidateNames(proposals, "材料を発注する")).toEqual([[]]);
      },
    );
  }

  defineCase(
    {
      steps: [
        {
          Given: "AI が、ビジネス別製品の製品Aを適合と判定し、候補に挙げるとき",
          When: ["診断送信 API に、困りごとがある「請求書発行」(負担の度合い 50) を指定して呼び出す"],
          Then: "「請求書発行」の提案の候補製品は 0 件になる",
        },
      ],
    },
    async () => {
      const proposals = await readProposals(
        {
          indirectTaskProductFits: { [invoicing]: [FITS_A] },
          candidateProductIds: { [invoicing]: [a] },
        },
        INVOICING_REQUEST,
      );

      expect(listCandidateNames(proposals, "請求書発行")).toEqual([[]]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "AI が、製品A、製品B、製品Cを適合と判定し、製品A、製品B、製品Cの順に候補に挙げるとき",
          When: ["診断送信 API に、困りごとがある「材料を発注する」(負担の度合い 50) を指定して呼び出す"],
          Then: "「材料を発注する」の提案の候補製品は、順に製品A、製品B、製品Cになる",
        },
      ],
    },
    async () => {
      const proposals = await readProposals(
        {
          processProductFits: { [materialOrder]: [FITS_A, FITS_B, FITS_C] },
          candidateProductIds: { [materialOrder]: [a, b, c] },
        },
        MATERIAL_ORDER_REQUEST,
      );

      expect(listCandidateNames(proposals, "材料を発注する")).toEqual([["製品A", "製品B", "製品C"]]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "AI が、製品A、製品B、製品C、製品Dを適合と判定し、製品D、製品C、製品B、製品Aの順に候補に挙げるとき",
          When: ["診断送信 API に、困りごとがある「材料を発注する」(負担の度合い 50) を指定して呼び出す"],
          Then: "「材料を発注する」の提案の候補製品は、順に製品D、製品C、製品Bになる",
        },
      ],
    },
    async () => {
      const proposals = await readProposals(
        {
          processProductFits: { [materialOrder]: [FITS_A, FITS_B, FITS_C, FITS_D] },
          candidateProductIds: { [materialOrder]: [d, c, b, a] },
        },
        MATERIAL_ORDER_REQUEST,
      );

      expect(listCandidateNames(proposals, "材料を発注する")).toEqual([["製品D", "製品C", "製品B"]]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given:
            "AI が、市場分類「請求」と「経理」に登録された製品Eを、「経理」の根拠URL「https://example.com/evidence/e2」を根拠に適合と判定し、候補に挙げるとき",
          When: ["診断送信 API に、困りごとがある「請求書発行」(負担の度合い 50) を指定して呼び出す"],
          Then: "「請求書発行」の提案の候補製品は、根拠URL「https://example.com/evidence/e2」の製品Eになる",
        },
      ],
    },
    async () => {
      const proposals = await readProposals(
        {
          indirectTaskProductFits: {
            [invoicing]: [{ ...FITS_E, evidenceUrls: ["https://example.com/evidence/e2"] }],
          },
          candidateProductIds: { [invoicing]: [e] },
        },
        INVOICING_REQUEST,
      );

      const candidates = proposals
        .filter((proposal) => proposal.target.name === "請求書発行")
        .map((proposal) => proposal.candidateProducts.map(({ name, evidenceUrls }) => ({ name, evidenceUrls })));
      expect(candidates).toEqual([[{ name: "製品E", evidenceUrls: ["https://example.com/evidence/e2"] }]]);
    },
  );
});
