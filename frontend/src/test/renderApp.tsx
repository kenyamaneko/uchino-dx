import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createHttpDiagnosisApi } from "../adapter/httpDiagnosisApi";
import { createSessionStorageStore } from "../adapter/sessionStorageStore";
import { App } from "../components/App";
import type { Printer } from "../port/printer";
import type { Dependencies } from "../state/dependencies";
import { createFakeDiagramRenderer } from "./fakeDiagramRenderer";
import { createFakePrinter } from "./fakePrinter";

/** 画面の外との接続のうち、通信は実物（テストでは通信の境界で応答を差し替える）、ブラウザの保存先は jsdom の実物を使う。図の描画だけは jsdom で測れないため差し替える。 */
export function createTestDependencies(printer: Printer = createFakePrinter()): Dependencies {
  return {
    api: createHttpDiagnosisApi(),
    sessionStore: createSessionStorageStore(() => window.sessionStorage),
    diagramRenderer: createFakeDiagramRenderer(),
    printer,
  };
}

/** アプリを描画する。再読み込みを再現するときは、もう一度呼ぶ。印刷を確かめるときは、印刷のフェイクを渡す。 */
export function renderApp(printer?: Printer) {
  const user = userEvent.setup();
  const view = render(<App dependencies={createTestDependencies(printer)} />);
  return { user, ...view };
}
