import type { DiagnoseResponse, ProcessLink } from "@uchino-dx/api-contract";
import type { InputDraft } from "../domain/draft";
import type { ReportContext } from "../domain/report";

/** 診断結果。links は、プロセスのつながりを読み取れなかったとき null。 */
export type StoredDiagnosisResult = {
  readonly response: DiagnoseResponse;
  readonly links: readonly ProcessLink[] | null;
  readonly context: ReportContext;
};

/** ブラウザのセッションに保持する内容。 */
export type StoredSession = {
  readonly draft: InputDraft | null;
  readonly diagnosis: StoredDiagnosisResult | null;
};

/** 読み込みの結果。保存した内容を読み込めなかったときは、破棄して unreadable にする。保存先を使えないときは unavailable にする。 */
export type LoadedSession =
  | { readonly status: "restored"; readonly session: StoredSession }
  | { readonly status: "empty" }
  | { readonly status: "unreadable" }
  | { readonly status: "unavailable" };

/** 診断の入力と結果の保持先。保存と消去は、保存先を使えないときに投げる。 */
export interface SessionStore {
  load(): LoadedSession;
  save(session: StoredSession): void;
  clear(): void;
}
