import type { ProcessLink } from "@uchino-dx/api-contract";
import { useEffect, useMemo, useRef, useState } from "react";
import { buildDiagramModel, type DiagramProcess, describeDiagram } from "../../domain/processDiagram";
import { useDependencies } from "../../state/dependencies";
import { StatusMessage } from "../common/StatusMessage";

type RenderState =
  | { readonly status: "rendering" }
  | { readonly status: "rendered"; readonly svg: string; readonly drawnLinkCount: number }
  | { readonly status: "failed" };

/** 回答された固有プロセスと、プロセスのつながりから描くプロセス図。 */
export function ProcessDiagram(props: {
  readonly processes: readonly DiagramProcess[];
  readonly links: readonly ProcessLink[];
}) {
  const { diagramRenderer } = useDependencies();
  const model = useMemo(() => buildDiagramModel(props.processes, props.links), [props.processes, props.links]);
  const [state, setState] = useState<RenderState>({ status: "rendering" });
  const canvasRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (canvasRef.current) canvasRef.current.innerHTML = state.status === "rendered" ? state.svg : "";
  }, [state]);

  useEffect(() => {
    let isCurrent = true;
    setState({ status: "rendering" });
    diagramRenderer
      .render(model)
      .then((rendered) => {
        if (isCurrent) setState({ status: "rendered", ...rendered });
      })
      .catch((error: unknown) => {
        console.error("プロセス図を描画できなかった", { error });
        if (isCurrent) setState({ status: "failed" });
      });
    return () => {
      isCurrent = false;
    };
  }, [model, diagramRenderer]);

  const description = describeDiagram(model);
  return (
    <figure
      className="diagram"
      aria-label={state.status === "rendered" ? `プロセスのつながり ${state.drawnLinkCount}本` : undefined}
    >
      {state.status === "rendering" ? <StatusMessage>プロセス図を描いています</StatusMessage> : null}
      {state.status === "failed" ? (
        <StatusMessage tone="error">{`プロセス図を描画できませんでした。${description}`}</StatusMessage>
      ) : null}
      <div
        ref={canvasRef}
        className="diagram__canvas"
        role="img"
        aria-label={description}
        hidden={state.status !== "rendered"}
      />
    </figure>
  );
}
