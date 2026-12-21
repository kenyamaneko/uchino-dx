import { format } from "node:util";
import { vi } from "vitest";

/** console.log・console.warn・console.error の出力を記録する。 */
export function recordLogs() {
  const record = (level: "log" | "warn" | "error") => {
    const lines: string[] = [];
    vi.spyOn(console, level).mockImplementation((...values: unknown[]) => {
      lines.push(format(...values));
    });
    return lines;
  };
  const information = record("log");
  const warnings = record("warn");
  const errors = record("error");
  return {
    readWarnings: () => warnings.join("\n"),
    readErrors: () => errors.join("\n"),
    readAll: () => [...information, ...warnings, ...errors].join("\n"),
  };
}
