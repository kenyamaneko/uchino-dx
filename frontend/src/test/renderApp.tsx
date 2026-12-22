import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createBrowserNavigationHistory } from "../adapter/browserNavigationHistory";
import { createHttpDiagnosisApi } from "../adapter/httpDiagnosisApi";
import { createSessionStorageStore } from "../adapter/sessionStorageStore";
import { App } from "../components/App";
import type { Dependencies } from "../state/dependencies";
import { createFakeDiagramRenderer } from "./fakeDiagramRenderer";
import { createFakePrinter } from "./fakePrinter";

/** 画面の外との接続のうち、通信は実物（テストでは通信の境界で応答を差し替える）、ブラウザの保存先と履歴は jsdom の実物を使う。図の描画と印刷は jsdom でできないため差し替える。 */
function createTestDependencies(): Dependencies {
  return {
    api: createHttpDiagnosisApi(),
    sessionStore: createSessionStorageStore(() => window.sessionStorage),
    navigationHistory: createBrowserNavigationHistory(() => window),
    diagramRenderer: createFakeDiagramRenderer(),
    printer: createFakePrinter(),
  };
}

/** アプリを描画する。再読み込みを再現するときは、もう一度呼ぶ。 */
export function renderApp() {
  const user = userEvent.setup();
  const view = render(<App dependencies={createTestDependencies()} />);
  return { user, ...view };
}
