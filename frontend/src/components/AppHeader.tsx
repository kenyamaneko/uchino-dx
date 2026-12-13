import { APP_TITLE } from "../constants/labels";

/** アプリのタイトルを出すヘッダー。 */
export function AppHeader(props: { readonly variant?: "default" | "report" }) {
  const isReport = props.variant === "report";
  // 診断結果では画面の最上位の見出しにし、ほかの画面では各画面が最上位の見出しを持つため、タイトルを見出しにしない。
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
