import type { ProcessLink } from "@uchino-dx/api-contract";
/** プロセス図に描く固有プロセス。 */
export type DiagramProcess = {
  readonly id: string;
  readonly name: string;
  readonly isProposalTarget: boolean;
};

/** プロセス図の部品。nodeId は図の記述で使う識別子。 */
export type DiagramNode = DiagramProcess & { readonly nodeId: string };

/** プロセス図の構造。矢印は、起点から終点へ向かう。 */
export type DiagramModel = {
  readonly nodes: readonly DiagramNode[];
  readonly arrows: readonly { readonly fromNodeId: string; readonly toNodeId: string }[];
};

const NODE_ID_PREFIX = "p";

/**
 * 回答された固有プロセスと、プロセスのつながり（起点と終点の組）から、プロセス図の構造を作る。
 * 回答にないIDを含む組は捨てる。
 */
export function buildDiagramModel(processes: readonly DiagramProcess[], links: readonly ProcessLink[]): DiagramModel {
  const nodes = processes.map((process, index) => ({ ...process, nodeId: `${NODE_ID_PREFIX}${index}` }));
  const nodeIdByProcessId = new Map(nodes.map((node) => [node.id, node.nodeId]));
  const arrows = links.flatMap((link) => {
    const fromNodeId = nodeIdByProcessId.get(link.fromProcessId);
    const toNodeId = nodeIdByProcessId.get(link.toProcessId);
    return fromNodeId !== undefined && toNodeId !== undefined ? [{ fromNodeId, toNodeId }] : [];
  });
  return { nodes, arrows };
}

/** スクリーンリーダーに伝える、プロセスのつながりの説明。 */
export function describeDiagram(model: DiagramModel): string {
  const nameByNodeId = new Map(model.nodes.map((node) => [node.nodeId, node.name]));
  const processNames = model.nodes.map((node) => node.name).join("、");
  if (model.arrows.length === 0) return `プロセス: ${processNames}。つながりはありません。`;
  const connections = model.arrows
    .map((arrow) => `${nameByNodeId.get(arrow.fromNodeId)}から${nameByNodeId.get(arrow.toNodeId)}`)
    .join("、");
  return `プロセス: ${processNames}。つながり: ${connections}。`;
}
