import { useEffect, useRef } from "react";
import { INQUIRY_FORM_URL } from "../../constants/inquiry";

const OPERATOR_NAME = "Ken Yamaneko";

/** プライバシーポリシー。診断の入力内容が、どこに送られ、どこに残るかを説明する。 */
export function PrivacyPolicyPage(props: { readonly onBack: () => void }) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <main className="page-main">
      <div className="page-title">
        <h1 ref={headingRef} tabIndex={-1}>
          プライバシーポリシー
        </h1>
        <p className="description">診断で入力した内容が、どこに送られ、どこに残るかを説明します。</p>
      </div>
      <section className="panel">
        <div className="panel__body policy">
          <section className="policy__section">
            <h2>このブラウザに残る内容</h2>
            <p>
              診断の入力と結果は、このブラウザのタブにだけ保存します。タブを閉じると消えます。このアプリのサーバーには保存しません。
            </p>
          </section>
          <section className="policy__section">
            <h2>AI に送る内容</h2>
            <p>
              診断のために、入力した次の内容を、Cloudflare の AI Gateway (AI との通信を中継するサービス)
              を通じて、Anthropic の AI (Claude) に送ります。
            </p>
            <ul className="policy__list">
              <li>選んだビジネス</li>
              <li>お客様が自社を選ぶ理由</li>
              <li>質問への回答</li>
              <li>選んだ業務と、業務ごとの困りごと</li>
              <li>担当人数と時間配分</li>
              <li>システム化の状況</li>
            </ul>
          </section>
          <section className="policy__section">
            <h2>AI Gateway の記録</h2>
            <p>AI に送った内容と、AI の応答は、Cloudflare の AI Gateway の記録に、一時的に残ります。</p>
          </section>
          <section className="policy__section">
            <h2>アクセスの記録</h2>
            <p>
              このアプリにアクセスしたときの通信の記録 (アクセスした URL など。接続元のアドレスを含むことがあります)
              と、エラーが起きたときの内容が、Cloudflare に最長7日間残ります。
            </p>
            <p>
              AI
              が作った質問や提案の一部を使えなかったときなどの警告の記録も、同じ期間残ります。警告の記録に入るのは、ビジネス・業務・製品を区別する番号などで、入力した内容は入りません。
            </p>
          </section>
          <section className="policy__section">
            <h2>利用回数の制限のために保存する内容</h2>
            <p>
              AI
              を使う操作に1日の回数の上限を設けるため、接続元のアドレスから作った、元の形には戻せない値と、日ごとの操作の回数を、このアプリのサーバーに保存します。
            </p>
          </section>
          <section className="policy__section">
            <h2>事業者と連絡先</h2>
            <p>事業者: {OPERATOR_NAME}</p>
            <p>
              連絡先:{" "}
              <a href={INQUIRY_FORM_URL} target="_blank" rel="noopener noreferrer">
                問い合わせフォーム
              </a>
            </p>
          </section>
        </div>
        <div className="panel__footer">
          <button type="button" className="button button--secondary" onClick={props.onBack}>
            ホーム画面に戻る
          </button>
        </div>
      </section>
    </main>
  );
}
