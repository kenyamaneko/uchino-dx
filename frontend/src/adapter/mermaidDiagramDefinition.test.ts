// @vitest-environment jsdom
import mermaid from "mermaid";
import { describe, expect } from "vitest";
import { buildDiagramModel } from "../domain/processDiagram";
import { defineCase } from "../test/defineCase";
import { buildFlowchartDefinition } from "./mermaidDiagramDefinition";

const COLORS = { proposalTargetFill: "#d4eddd", proposalTargetStroke: "#214f3e" };

describe("[本体:IT導入提案:診断結果レポート]プロセス図の記述", () => {
  const flowchartCases = [
    {
      when: '固有プロセス『「図面」を確認する』から、引用符を含む提案の対象の固有プロセス『見積"納期"回答』へのプロセスのつながりを持つプロセス図の、記述を作る',
      viewpoints: undefined,
      processes: [
        { id: "a", name: "「図面」を確認する", isProposalTarget: false },
        { id: "b", name: '見積"納期"回答', isProposalTarget: true },
      ],
      links: [{ fromProcessId: "a", toProcessId: "b" }],
    },
    {
      when: "固有プロセス『加工する』1件で、プロセスのつながり0件のプロセス図の、記述を作る",
      viewpoints: ["件数・有無"] as const,
      processes: [{ id: "a", name: "加工する", isProposalTarget: false }],
      links: [],
    },
  ];

  for (const row of flowchartCases) {
    defineCase(
      {
        種別: "単体テスト",
        正常異常: "正常系",
        観点: row.viewpoints,
        steps: [{ When: [row.when], Then: "Mermaid が、フローチャートの記述として読み取れる" }],
      },
      async () => {
        const model = buildDiagramModel(row.processes, row.links);
        const result = await mermaid.parse(buildFlowchartDefinition(model, COLORS));
        expect(result).toMatchObject({ diagramType: "flowchart-v2" });
      },
    );
  }
});
