import type { DiagramRenderer } from "../port/diagramRenderer";
import { buildFlowchartDefinition, type DiagramColors } from "./mermaidDiagramDefinition";

const DIAGRAM_FONT_SIZE = "16px";
const NODE_LABEL_WRAPPING_WIDTH = 240;
const NODE_SPACING = 40;
const RANK_SPACING = 56;
const DIAGRAM_PADDING = 16;

const DRAWN_LINK_SELECTOR = ".flowchart-link";
const PROPOSAL_TARGET_FILL_VARIABLE = "--color-proposal-target";
const PROPOSAL_TARGET_STROKE_VARIABLE = "--color-primary";

let renderCount = 0;

function readColor(variableName: string): string {
  const color = getComputedStyle(document.documentElement).getPropertyValue(variableName).trim();
  if (color === "") throw new Error(`色の変数が定義されていない: ${variableName}`);
  return color;
}

function readDiagramColors(): DiagramColors {
  return {
    proposalTargetFill: readColor(PROPOSAL_TARGET_FILL_VARIABLE),
    proposalTargetStroke: readColor(PROPOSAL_TARGET_STROKE_VARIABLE),
  };
}

function countDrawnLinks(svg: string): number {
  return new DOMParser().parseFromString(svg, "text/html").querySelectorAll(DRAWN_LINK_SELECTOR).length;
}

/** Mermaid でプロセス図を描く。 */
export function createMermaidDiagramRenderer(): DiagramRenderer {
  return {
    async render(model) {
      // ブラウザで要素の大きさを測るため、描画の部品はブラウザでだけ読み込む。
      const { default: mermaid } = await import("mermaid");
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: "strict",
        themeVariables: { fontSize: DIAGRAM_FONT_SIZE },
        flowchart: {
          htmlLabels: false,
          wrappingWidth: NODE_LABEL_WRAPPING_WIDTH,
          nodeSpacing: NODE_SPACING,
          rankSpacing: RANK_SPACING,
          padding: DIAGRAM_PADDING,
        },
      });
      renderCount += 1;
      const definition = buildFlowchartDefinition(model, readDiagramColors());
      const { svg } = await mermaid.render(`process-diagram-${renderCount}`, definition);
      return { svg, drawnLinkCount: countDrawnLinks(svg) };
    },
  };
}
