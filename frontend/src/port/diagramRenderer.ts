import type { DiagramModel } from "../domain/processDiagram";

/** 描いたプロセス図。drawnLinkCount は、図に描かれたつながりの矢印の本数。 */
export type RenderedDiagram = {
  readonly svg: string;
  readonly drawnLinkCount: number;
};

/** プロセス図の構造を、画面に出す図（SVG の文字列）にする。 */
export interface DiagramRenderer {
  render(model: DiagramModel): Promise<RenderedDiagram>;
}
