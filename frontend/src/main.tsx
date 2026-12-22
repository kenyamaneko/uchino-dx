import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserNavigationHistory } from "./adapter/browserNavigationHistory";
import { createBrowserPrinter } from "./adapter/browserPrinter";
import { createHttpDiagnosisApi } from "./adapter/httpDiagnosisApi";
import { createMermaidDiagramRenderer } from "./adapter/mermaidDiagramRenderer";
import { createSessionStorageStore } from "./adapter/sessionStorageStore";
import { App } from "./components/App";
import "./components/app.css";

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("root 要素が見つかりません");

createRoot(rootElement).render(
  <StrictMode>
    <App
      dependencies={{
        api: createHttpDiagnosisApi(),
        sessionStore: createSessionStorageStore(() => window.sessionStorage),
        navigationHistory: createBrowserNavigationHistory(() => window),
        diagramRenderer: createMermaidDiagramRenderer(),
        printer: createBrowserPrinter(),
      }}
    />
  </StrictMode>,
);
