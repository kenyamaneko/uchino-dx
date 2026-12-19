/** 表示しているページを、ブラウザの印刷機能で出力する。PDF として保存する場合も、印刷ダイアログから行う。 */
export interface Printer {
  print(): void;
}
