import type { DiagramRenderer } from "../port/diagramRenderer";

/** 図を描かず、描くリクエストがあったことだけを示す SVG を返すプロセス図の描画。要素の大きさを測れない jsdom で使う。 */
export function createFakeDiagramRenderer(): DiagramRenderer {
  return {
    render: async () => ({
      svg: '<svg xmlns="http://www.w3.org/2000/svg" role="presentation"></svg>',
      drawnLinkCount: 0,
    }),
  };
}
