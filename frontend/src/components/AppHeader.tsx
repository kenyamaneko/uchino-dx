import { APP_TITLE } from "../constants/labels";

/** 入力画面とプライバシーポリシーのヘッダー。 */
export function AppHeader() {
  return (
    <header className="app-header">
      <div className="app-header__inner">
        <span aria-hidden="true" className="app-header__logo">
          DX
        </span>
        <p className="app-header__title">{APP_TITLE}</p>
      </div>
    </header>
  );
}
