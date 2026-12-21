import { APP_TITLE } from "../constants/labels";

/** アプリのタイトルを出すヘッダー。 */
export function AppHeader(props: { readonly variant?: "default" | "report" }) {
  const isReport = props.variant === "report";
  // 診断結果以外の画面は各画面が最上位の見出しを持つため、診断結果でだけタイトルを最上位の見出しにする。
  const Title = isReport ? "h1" : "p";
  return (
    <header className={isReport ? "app-header app-header--report" : "app-header"}>
      <div className="app-header__inner">
        <span aria-hidden="true" className="app-header__logo">
          DX
        </span>
        <Title className="app-header__title">{APP_TITLE}</Title>
      </div>
    </header>
  );
}
