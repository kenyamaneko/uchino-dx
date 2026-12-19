import { APP_TITLE } from "../../constants/labels";
import { StatusMessage } from "../common/StatusMessage";

const SESSION_DISCARDED_MESSAGE = "保存していた診断の内容を読み込めなかったため、破棄しました。";

/** ホーム画面。アプリの概要と、診断を始めるボタン、プライバシーポリシーを開くボタン。 */
export function HomePage(props: {
  readonly onStart: () => void;
  readonly onOpenPrivacyPolicy: () => void;
  readonly hasDiscardedSession: boolean;
}) {
  return (
    <main className="page-main">
      <div className="page-title">
        <h1>{APP_TITLE}</h1>
        <p className="description">事業の内容と間接部門の業務について答えると、攻めと守りの投資を提案します。</p>
      </div>
      <section className="panel">
        <div className="panel__body">
          <p>
            回答は、このブラウザのタブを閉じると消えます。このアプリのサーバーには保存しません。ただし、診断のために AI
            へ送った内容の記録が、一時的に残ります。詳しくは、
            <button type="button" className="link-button" onClick={props.onOpenPrivacyPolicy}>
              プライバシーポリシー
            </button>
            をご覧ください。
          </p>
          {props.hasDiscardedSession ? <StatusMessage>{SESSION_DISCARDED_MESSAGE}</StatusMessage> : null}
          <button type="button" className="button button--primary" onClick={props.onStart}>
            診断を始める
          </button>
        </div>
      </section>
    </main>
  );
}
