import { createContext, type ReactNode, useContext } from "react";
import type { DiagnosisApi } from "../port/diagnosisApi";
import type { DiagramRenderer } from "../port/diagramRenderer";
import type { NavigationHistory } from "../port/navigationHistory";
import type { Printer } from "../port/printer";
import type { SessionStore } from "../port/sessionStore";

/** 画面が使う外部との接続。 */
export type Dependencies = {
  readonly api: DiagnosisApi;
  readonly sessionStore: SessionStore;
  readonly navigationHistory: NavigationHistory;
  readonly diagramRenderer: DiagramRenderer;
  readonly printer: Printer;
};

const DependenciesContext = createContext<Dependencies | null>(null);

/** 画面が使う外部との接続を、配下の画面に渡す。 */
export function DependenciesProvider(props: { readonly value: Dependencies; readonly children: ReactNode }) {
  return <DependenciesContext.Provider value={props.value}>{props.children}</DependenciesContext.Provider>;
}

/** 画面が使う外部との接続を受け取る。 */
export function useDependencies(): Dependencies {
  const dependencies = useContext(DependenciesContext);
  if (!dependencies) throw new Error("DependenciesProvider の中で使う必要があります");
  return dependencies;
}
