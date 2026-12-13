import type { StoredDiagnosisResult } from "../../port/sessionStore";
import { useDependencies } from "../../state/dependencies";
import { IndirectPage } from "./IndirectPage";
import { ProcessPage } from "./ProcessPage";
import { ProposalPage } from "./ProposalPage";

const INQUIRY_FORM_URL = "https://forms.gle/3Ufx2PUYRW8N4mEp9";

/** 診断結果。3ページで、攻めの投資・守りの投資、貴社のプロセス、間接部門を表示する。 */
export function ResultPage(props: { readonly diagnosis: StoredDiagnosisResult; readonly onStartNew: () => void }) {
  const { diagnosis } = props;
  const { printer } = useDependencies();
  return (
    <main className="report">
      <ProposalPage response={diagnosis.response} businessName={diagnosis.context.businessName} />
      <ProcessPage response={diagnosis.response} context={diagnosis.context} links={diagnosis.links} />
      <IndirectPage response={diagnosis.response} context={diagnosis.context} />
      <div className="report__actions">
        <button type="button" className="button button--secondary" onClick={() => printer.print()}>
          PDF出力
        </button>
        <a className="button button--secondary" href={INQUIRY_FORM_URL} target="_blank" rel="noopener noreferrer">
          問い合わせ
        </a>
        <button type="button" className="button button--primary" onClick={props.onStartNew}>
          新しい診断を始める
        </button>
      </div>
    </main>
  );
}
