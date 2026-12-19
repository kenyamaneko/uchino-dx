import { useState } from "react";
import { type Dependencies, DependenciesProvider } from "../state/dependencies";
import { useSession } from "../state/useSession";
import { AppHeader } from "./AppHeader";
import { StatusMessage } from "./common/StatusMessage";
import { HomePage } from "./home/HomePage";
import { InputPage } from "./input/InputPage";
import { PrivacyPolicyPage } from "./privacy/PrivacyPolicyPage";
import { ResultPage } from "./result/ResultPage";

const STORAGE_UNAVAILABLE_MESSAGE = "このブラウザでは診断の内容を保存できません。再読み込みすると入力が消えます。";

/** アプリの入口。保持している診断の内容から、ホーム・入力・診断結果のどれを出すか決める。プライバシーポリシーは、ホームから開く。 */
export function App(props: { readonly dependencies: Dependencies }) {
  const controller = useSession(props.dependencies.sessionStore);
  const { session } = controller;
  const [isPrivacyPolicyOpen, setIsPrivacyPolicyOpen] = useState(false);
  const warning =
    controller.notice === "storage-unavailable" ? (
      <StatusMessage tone="error">{STORAGE_UNAVAILABLE_MESSAGE}</StatusMessage>
    ) : null;

  if (session.diagnosis) {
    return (
      <DependenciesProvider value={props.dependencies}>
        {warning}
        <ResultPage diagnosis={session.diagnosis} onStartNew={controller.resetDiagnosis} />
      </DependenciesProvider>
    );
  }
  return (
    <DependenciesProvider value={props.dependencies}>
      <AppHeader />
      {warning}
      {session.draft ? (
        <InputPage
          draft={session.draft}
          updateDraft={controller.updateDraft}
          onCompleted={controller.completeDiagnosis}
        />
      ) : isPrivacyPolicyOpen ? (
        <PrivacyPolicyPage onBack={() => setIsPrivacyPolicyOpen(false)} />
      ) : (
        <HomePage
          onStart={controller.startDiagnosis}
          onOpenPrivacyPolicy={() => setIsPrivacyPolicyOpen(true)}
          hasDiscardedSession={controller.notice === "discarded"}
        />
      )}
    </DependenciesProvider>
  );
}
