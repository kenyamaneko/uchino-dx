import { INPUT_STEPS, type InputStep } from "../domain/draft";
import type { Screen } from "../domain/screen";
import { type Dependencies, DependenciesProvider } from "../state/dependencies";
import { useScreenNavigation } from "../state/useScreenNavigation";
import { useSession } from "../state/useSession";
import { assertNever } from "../utils/assertNever";
import { AppHeader } from "./AppHeader";
import { StatusMessage } from "./common/StatusMessage";
import { HomePage } from "./home/HomePage";
import { InputPage } from "./input/InputPage";
import { PrivacyPolicyPage } from "./privacy/PrivacyPolicyPage";
import { ResultPage } from "./result/ResultPage";

const STORAGE_UNAVAILABLE_MESSAGE = "このブラウザでは診断の内容を保存できません。再読み込みすると入力が消えます。";

/** アプリの入口。履歴が示す画面 (ホーム・プライバシーポリシー・入力・診断結果) を出す。 */
export function App(props: { readonly dependencies: Dependencies }) {
  const controller = useSession(props.dependencies.sessionStore);
  const { session } = controller;
  const navigation = useScreenNavigation(props.dependencies.navigationHistory, session, controller.updateDraft);
  const warning =
    controller.notice === "storage-unavailable" ? (
      <StatusMessage tone="error">{STORAGE_UNAVAILABLE_MESSAGE}</StatusMessage>
    ) : null;

  function startDiagnosis(): void {
    controller.startDiagnosis();
    navigation.moveTo({ kind: "input", step: INPUT_STEPS.businessOverview });
  }

  function moveToInputStep(step: InputStep): void {
    navigation.moveTo({ kind: "input", step });
  }

  function returnHome(): void {
    navigation.returnToStart();
  }

  function renderPage(screen: Exclude<Screen, { readonly kind: "result" }>) {
    switch (screen.kind) {
      case "home":
        return (
          <HomePage
            onStart={startDiagnosis}
            onOpenPrivacyPolicy={() => navigation.moveTo({ kind: "privacyPolicy" })}
            hasDiscardedSession={controller.notice === "discarded"}
          />
        );
      case "privacyPolicy":
        return <PrivacyPolicyPage onBack={navigation.goBack} />;
      case "input":
        if (!session.draft) throw new Error("入力の画面を出すのに、保持している入力がありません");
        return (
          <InputPage
            draft={session.draft}
            updateDraft={controller.updateDraft}
            onMoveToStep={moveToInputStep}
            onBack={navigation.goBack}
            onBusyChange={navigation.setBlocked}
            onCompleted={(diagnosis) => {
              controller.completeDiagnosis(diagnosis);
              navigation.moveTo({ kind: "result" });
            }}
          />
        );
      default:
        return assertNever(screen);
    }
  }

  if (navigation.screen.kind === "result") {
    if (!session.diagnosis) throw new Error("診断結果の画面を出すのに、保持している診断結果がありません");
    return (
      <DependenciesProvider value={props.dependencies}>
        {warning}
        <ResultPage
          diagnosis={session.diagnosis}
          onBackToHome={returnHome}
          onOpenPrivacyPolicy={() => navigation.moveTo({ kind: "privacyPolicy" })}
        />
      </DependenciesProvider>
    );
  }
  return (
    <DependenciesProvider value={props.dependencies}>
      {navigation.screen.kind === "home" ? null : <AppHeader />}
      {warning}
      {renderPage(navigation.screen)}
    </DependenciesProvider>
  );
}
