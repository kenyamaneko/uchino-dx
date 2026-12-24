import type { StoredDiagnosisResult } from "../../domain/report";
import { useDependencies } from "../../state/dependencies";
import { AppFooter } from "../AppFooter";
import { IndirectPage } from "./IndirectPage";
import { ProcessPage } from "./ProcessPage";
import { ProposalPage } from "./ProposalPage";

/** 診断結果。投資提案、事業部門・間接部門の評価、PDF出力を表示する。 */
export function ResultPage(props: {
  readonly diagnosis: StoredDiagnosisResult;
  readonly onBackToHome: () => void;
  readonly onOpenPrivacyPolicy: () => void;
}) {
  const { diagnosis } = props;
  const { printer } = useDependencies();
  return (
    <>
      <main className="report">
        <h1 className="visually-hidden">診断結果</h1>
        <ProposalPage response={diagnosis.response} />
        <div className="report-systemization">
          <ProcessPage response={diagnosis.response} context={diagnosis.context} />
          <IndirectPage response={diagnosis.response} context={diagnosis.context} />
        </div>
        <div className="report__actions">
          <p className="report-save-note">
            ブラウザのタブを閉じると、診断結果は消えます。
            <br />
            結果を残したい場合はPDFで保存してください。
          </p>
          <button type="button" className="button button--primary report-pdf-button" onClick={() => printer.print()}>
            結果をPDFで保存
          </button>
          <button type="button" className="button button--secondary" onClick={props.onBackToHome}>
            TOPページに戻る
          </button>
        </div>
      </main>
      <AppFooter onOpenPrivacyPolicy={props.onOpenPrivacyPolicy} showInquiry />
    </>
  );
}
