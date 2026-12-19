import { describe, expect } from "vitest";
import { defineCase } from "../test/defineCase";
import { buildDiagramModel, describeDiagram } from "./processDiagram";

const processes = [
  { id: "process-drawing", name: "図面を確認する", isProposalTarget: false },
  { id: "process-estimate", name: "見積・納期回答", isProposalTarget: true },
  { id: "process-record", name: "加工・検査実績を記録する", isProposalTarget: false },
];

const PROCESSES_INPUT =
  "固有プロセス『図面を確認する』、提案の対象の固有プロセス『見積・納期回答』、固有プロセス『加工・検査実績を記録する』";
const THEN_PROCESS_ORDER = "固有プロセスは、『図面を確認する』『見積・納期回答』『加工・検査実績を記録する』の順に並ぶ";
const THEN_NO_ARROW = "矢印は0本になる";

describe("[本体:IT導入提案:診断結果レポート]プロセス図の構造", () => {
  const nodeOrderCases = [
    {
      when: `${PROCESSES_INPUT}と、『図面を確認する』から『見積・納期回答』へのプロセスのつながりで、プロセス図の構造を作る`,
      viewpoints: undefined,
      links: [{ fromProcessId: "process-drawing", toProcessId: "process-estimate" }],
    },
    {
      when: `${PROCESSES_INPUT}と、プロセスのつながり0件で、プロセス図の構造を作る`,
      viewpoints: ["件数・有無"] as const,
      links: [],
    },
  ];

  for (const row of nodeOrderCases) {
    defineCase(
      {
        種別: "単体テスト",
        正常異常: "正常系",
        観点: row.viewpoints,
        steps: [{ When: [row.when], Then: THEN_PROCESS_ORDER }],
      },
      () => {
        const model = buildDiagramModel(processes, row.links);
        expect(model.nodes.map((node) => node.name)).toEqual([
          "図面を確認する",
          "見積・納期回答",
          "加工・検査実績を記録する",
        ]);
      },
    );
  }

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [
            `${PROCESSES_INPUT}と、『図面を確認する』から『見積・納期回答』へのプロセスのつながりで、プロセス図の構造を作る`,
          ],
          Then: "矢印は、『図面を確認する』から『見積・納期回答』への1本になる",
        },
      ],
    },
    () => {
      const model = buildDiagramModel(processes, [
        { fromProcessId: "process-drawing", toProcessId: "process-estimate" },
      ]);
      const nameByNodeId = new Map(model.nodes.map((node) => [node.nodeId, node.name]));
      expect(
        model.arrows.map((arrow) => [nameByNodeId.get(arrow.fromNodeId), nameByNodeId.get(arrow.toNodeId)]),
      ).toEqual([["図面を確認する", "見積・納期回答"]]);
    },
  );

  const noArrowCases = [
    {
      outcome: "異常系",
      viewpoints: undefined,
      when: `${PROCESSES_INPUT}と、回答にない固有プロセス『出荷する』から『見積・納期回答』へのプロセスのつながりで、プロセス図の構造を作る`,
      links: [{ fromProcessId: "process-shipping", toProcessId: "process-estimate" }],
    },
    {
      outcome: "異常系",
      viewpoints: undefined,
      when: `${PROCESSES_INPUT}と、『図面を確認する』から回答にない固有プロセス『出荷する』へのプロセスのつながりで、プロセス図の構造を作る`,
      links: [{ fromProcessId: "process-drawing", toProcessId: "process-shipping" }],
    },
    {
      outcome: "正常系",
      viewpoints: ["件数・有無"] as const,
      when: `${PROCESSES_INPUT}と、プロセスのつながり0件で、プロセス図の構造を作る`,
      links: [],
    },
  ] as const;

  for (const row of noArrowCases) {
    defineCase(
      {
        種別: "単体テスト",
        正常異常: row.outcome,
        観点: row.viewpoints,
        steps: [{ When: [row.when], Then: THEN_NO_ARROW }],
      },
      () => {
        expect(buildDiagramModel(processes, row.links).arrows).toEqual([]);
      },
    );
  }

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [`${PROCESSES_INPUT}と、プロセスのつながり0件で、プロセス図の構造を作る`],
          Then: "提案の対象の固有プロセスは『見積・納期回答』だけになる",
        },
      ],
    },
    () => {
      const model = buildDiagramModel(processes, []);
      expect(model.nodes.filter((node) => node.isProposalTarget).map((node) => node.name)).toEqual(["見積・納期回答"]);
    },
  );
});

describe("[本体:IT導入提案:診断結果レポート]プロセス図の読み上げの説明", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [
            `${PROCESSES_INPUT}と、『図面を確認する』から『見積・納期回答』へのプロセスのつながりを持つプロセス図の、読み上げの説明を作る`,
          ],
          Then: "説明は『プロセス: 図面を確認する、見積・納期回答、加工・検査実績を記録する。つながり: 図面を確認するから見積・納期回答。』になる",
        },
      ],
    },
    () => {
      const model = buildDiagramModel(processes, [
        { fromProcessId: "process-drawing", toProcessId: "process-estimate" },
      ]);
      expect(describeDiagram(model)).toBe(
        "プロセス: 図面を確認する、見積・納期回答、加工・検査実績を記録する。つながり: 図面を確認するから見積・納期回答。",
      );
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          When: [`${PROCESSES_INPUT}と、プロセスのつながり0件のプロセス図の、読み上げの説明を作る`],
          Then: "説明は『プロセス: 図面を確認する、見積・納期回答、加工・検査実績を記録する。つながりはありません。』になる",
        },
      ],
    },
    () => {
      expect(describeDiagram(buildDiagramModel(processes, []))).toBe(
        "プロセス: 図面を確認する、見積・納期回答、加工・検査実績を記録する。つながりはありません。",
      );
    },
  );
});
