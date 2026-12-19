import { screen } from "@testing-library/react";
import type { Printer } from "../port/printer";

/** 印刷ダイアログを開かず、印刷を指示した時点で画面に出ている見出しを順に持つ印刷のフェイク。 */
export function createFakePrinter(): Printer & { readonly printedHeadings: string[][] } {
  const printedHeadings: string[][] = [];
  return {
    print: () => {
      printedHeadings.push(screen.queryAllByRole("heading").map((heading) => heading.textContent ?? ""));
    },
    printedHeadings,
  };
}
