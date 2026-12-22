import { z } from "zod";
import type { HistoryEntry, NavigationHistory } from "../port/navigationHistory";
import { inputStepSchema } from "./inputStepSchema";

const screenSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("home") }),
  z.object({ kind: z.literal("privacyPolicy") }),
  z.object({ kind: z.literal("input"), step: inputStepSchema }),
  z.object({ kind: z.literal("result") }),
]);

const entrySchema = z.object({ screen: screenSchema, depth: z.number().int().nonnegative() });

function readEntry(state: unknown): HistoryEntry | null {
  const parsed = entrySchema.safeParse(state);
  return parsed.success ? parsed.data : null;
}

/** ブラウザの履歴 (History API) に、画面の移動を残す。URL は変えず、エントリの状態に画面を持つ。 */
export function createBrowserNavigationHistory(getWindow: () => Window): NavigationHistory {
  return {
    readCurrent() {
      return readEntry(getWindow().history.state);
    },
    push(entry) {
      getWindow().history.pushState(entry, "");
    },
    replace(entry) {
      getWindow().history.replaceState(entry, "");
    },
    go(delta) {
      getWindow().history.go(delta);
    },
    subscribe(listener) {
      const target = getWindow();
      const handlePopState = (event: PopStateEvent) => listener(readEntry(event.state));
      target.addEventListener("popstate", handlePopState);
      return () => target.removeEventListener("popstate", handlePopState);
    },
  };
}
