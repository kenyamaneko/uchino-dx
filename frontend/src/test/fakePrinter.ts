import type { Printer } from "../port/printer";

/** 印刷ダイアログを開かない印刷のフェイク。 */
export function createFakePrinter(): Printer {
  return { print: () => undefined };
}
