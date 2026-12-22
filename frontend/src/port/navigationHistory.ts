import type { Screen } from "../domain/screen";

/** 履歴の1つのエントリ。depth は、アプリが置いた最初のエントリを 0 とした、そのエントリの位置。 */
export type HistoryEntry = {
  readonly screen: Screen;
  readonly depth: number;
};

/** 画面の移動の履歴。ブラウザの戻る・進むの対象になる。 */
export interface NavigationHistory {
  /** 現在のエントリ。アプリが置いたエントリでないときは null。 */
  readCurrent(): HistoryEntry | null;
  /** 現在のエントリの後ろにエントリを積む。後ろにあったエントリは消える。 */
  push(entry: HistoryEntry): void;
  /** 現在のエントリを置き換える。 */
  replace(entry: HistoryEntry): void;
  /** 履歴の中を delta 件だけ移動する。移動が終わると、subscribe で登録した通知が届く。 */
  go(delta: number): void;
  /** 戻る・進む・go で現在のエントリが変わったときの通知を登録する。アプリが置いたエントリでないときは、null で通知する。登録を解除する関数を返す。 */
  subscribe(listener: (entry: HistoryEntry | null) => void): () => void;
}
