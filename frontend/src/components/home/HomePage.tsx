import { useRef } from "react";
import { APP_TITLE_LINES } from "../../constants/labels";
import { useDiagnosisStartAvailability } from "../../hooks/useDiagnosisStartAvailability";
import { AppFooter } from "../AppFooter";
import { StatusMessage } from "../common/StatusMessage";
import { DiagnosisStartButton } from "./DiagnosisStartButton";
import { HomeResultExample } from "./HomeResultExample";
import heroImage from "./hero.jpg";
import "./home.css";

const SESSION_DISCARDED_MESSAGE = "保存していた診断の内容を読み込めなかったため、破棄しました。";

/** ホーム画面。アプリの紹介、診断結果の例、診断開始ボタンを表示する。 */
export function HomePage(props: {
  readonly onStart: () => void;
  readonly onOpenPrivacyPolicy: () => void;
  readonly hasDiscardedSession: boolean;
}) {
  const availability = useDiagnosisStartAvailability();
  const examplesRef = useRef<HTMLElement>(null);

  return (
    <>
      <main className="home-page">
        <section className="home-hero" aria-labelledby="hero-title">
          <div className="home-wrap home-hero__grid">
            <div className="home-hero__copy">
              <p className="home-hero__audience">中小企業のためのIT投資診断</p>
              <h1 id="hero-title">
                {APP_TITLE_LINES[0]}
                <br />
                {APP_TITLE_LINES[1]}
              </h1>
              <p className="home-hero__description">
                自社の強みや仕事の困りごと、ITの活用状況から、
                <br />
                どんなIT投資をすればよいか提案します。
              </p>
              {props.hasDiscardedSession ? <StatusMessage>{SESSION_DISCARDED_MESSAGE}</StatusMessage> : null}
              {availability.notice ? (
                <StatusMessage tone={availability.notice.tone}>{availability.notice.message}</StatusMessage>
              ) : null}
              <div className="home-hero__actions">
                <DiagnosisStartButton onStart={props.onStart} isStartable={availability.isStartable} />
                <button
                  type="button"
                  className="button button--secondary home-start-button"
                  onClick={() => examplesRef.current?.scrollIntoView({ block: "start" })}
                >
                  診断結果の例を見る
                </button>
              </div>
            </div>
            <figure className="home-hero__picture">
              <img src={heroImage} alt="" width={1250} height={938} />
            </figure>
          </div>
        </section>
        <section className="home-wrap home-benefits" aria-labelledby="benefits-title">
          <h2 id="benefits-title" className="home-section-heading">
            診断でわかること
          </h2>
          <div className="home-benefits__grid">
            <article className="home-benefit">
              <div className="home-benefit__icon" aria-hidden="true">
                ↗
              </div>
              <h3>
                自社の強みを伸ばす
                <br />
                攻めの投資
              </h3>
              <p>お客様に選ばれる理由を分析して、自社の強みを伸ばすためのIT投資をご提案します</p>
            </article>
            <article className="home-benefit">
              <div className="home-benefit__icon home-benefit__icon--blue" aria-hidden="true">
                ✓
              </div>
              <h3>
                業務の負担を減らす
                <br />
                守りの投資
              </h3>
              <p>手作業が多い仕事や時間がかかる仕事を分析して、ITで負担を減らす方法をご提案します</p>
            </article>
          </div>
        </section>
        <section ref={examplesRef} className="home-examples" aria-labelledby="examples-title">
          <div className="home-wrap">
            <div className="home-examples__heading">
              <h2 id="examples-title" className="home-section-heading">
                診断結果の例
              </h2>
              <p>架空の金属加工会社の例です。内容は回答によって変わります。</p>
            </div>
            <HomeResultExample />
          </div>
        </section>
        <div className="home-wrap home-cta">
          <p id="diagnosis-duration" className="home-duration">
            所要時間の目安 10〜15分
          </p>
          <DiagnosisStartButton
            onStart={props.onStart}
            isStartable={availability.isStartable}
            descriptionId="diagnosis-duration"
          />
        </div>
      </main>
      <AppFooter onOpenPrivacyPolicy={props.onOpenPrivacyPolicy} />
    </>
  );
}
