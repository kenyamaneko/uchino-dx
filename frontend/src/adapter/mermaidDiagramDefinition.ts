import type { DiagramModel } from "../domain/processDiagram";

const PROPOSAL_TARGET_CLASS = "proposalTarget";
const PROPOSAL_TARGET_STROKE_WIDTH = "3px";

/** 提案の対象の固有プロセスを塗る色。 */
export type DiagramColors = {
  readonly proposalTargetFill: string;
  readonly proposalTargetStroke: string;
};

function escapeLabel(label: string): string {
  return label.replace(/"/g, "#quot;");
}

/** プロセス図の構造を、Mermaid のフローチャートの記述にする。 */
export function buildFlowchartDefinition(model: DiagramModel, colors: DiagramColors): string {
  const lines = ["flowchart LR"];
  for (const node of model.nodes) lines.push(`  ${node.nodeId}["${escapeLabel(node.name)}"]`);
  for (const arrow of model.arrows) lines.push(`  ${arrow.fromNodeId} --> ${arrow.toNodeId}`);
  lines.push(
    `  classDef ${PROPOSAL_TARGET_CLASS} fill:${colors.proposalTargetFill},stroke:${colors.proposalTargetStroke},stroke-width:${PROPOSAL_TARGET_STROKE_WIDTH}`,
  );
  const targetIds = model.nodes.filter((node) => node.isProposalTarget).map((node) => node.nodeId);
  if (targetIds.length > 0) lines.push(`  class ${targetIds.join(",")} ${PROPOSAL_TARGET_CLASS}`);
  return lines.join("\n");
}
