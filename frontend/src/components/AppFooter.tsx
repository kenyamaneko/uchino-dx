import { INQUIRY_FORM_URL, OPERATOR_NAME } from "../constants/inquiry";

/** ホーム画面と診断結果画面のフッター。 */
export function AppFooter(props: { readonly onOpenPrivacyPolicy: () => void; readonly showInquiry?: boolean }) {
  return (
    <footer className="app-footer">
      <div className="app-footer__inner">
        <span className="app-footer__copyright">© {OPERATOR_NAME}</span>
        <button type="button" className="app-footer__link" onClick={props.onOpenPrivacyPolicy}>
          プライバシーポリシー
        </button>
        {props.showInquiry ? (
          <a className="app-footer__link" href={INQUIRY_FORM_URL} target="_blank" rel="noopener noreferrer">
            お問い合わせ
          </a>
        ) : null}
      </div>
    </footer>
  );
}
