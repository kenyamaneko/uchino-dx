import type { Printer } from "../port/printer";

/** ブラウザの印刷ダイアログを開く。 */
export function createBrowserPrinter(): Printer {
  return { print: () => window.print() };
}
