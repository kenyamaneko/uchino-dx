import { useCallback, useLayoutEffect, useState } from "react";
import { createInitialDraft, type InputDraft } from "../domain/draft";
import type { StoredDiagnosisResult } from "../domain/report";
import type { SessionStore, StoredSession } from "../port/sessionStore";

/** 画面に出す案内のうち、保持に関するもの。 */
export type SessionNotice = "discarded" | "storage-unavailable" | null;

const INITIAL_NOTICES: Record<"unreadable" | "unavailable", SessionNotice> = {
  unreadable: "discarded",
  unavailable: "storage-unavailable",
};

function clearStore(store: SessionStore): SessionNotice {
  try {
    store.clear();
    return null;
  } catch (error) {
    console.warn("セッションストレージを消去できない", { error });
    return "storage-unavailable";
  }
}

/** 保持している診断の入力と結果、およびその操作。 */
export type SessionController = {
  readonly session: StoredSession;
  readonly notice: SessionNotice;
  /** 新しい診断を始める。保持している入力と結果を消し、空の入力を保持する。 */
  readonly startDiagnosis: () => void;
  readonly updateDraft: (update: (draft: InputDraft) => InputDraft) => void;
  readonly completeDiagnosis: (diagnosis: StoredDiagnosisResult) => void;
  /** 保持している入力と結果を消して、ホームに戻る。 */
  readonly resetDiagnosis: () => void;
};

const EMPTY_SESSION: StoredSession = { draft: null, diagnosis: null };

/** 診断の入力と結果を、セッションに保持する。再読み込みしたときは保持した内容から始める。 */
export function useSession(store: SessionStore): SessionController {
  const [initial] = useState(() => store.load());
  const [session, setSession] = useState<StoredSession>(
    initial.status === "restored" ? initial.session : EMPTY_SESSION,
  );
  const [notice, setNotice] = useState<SessionNotice>(
    initial.status === "unreadable" || initial.status === "unavailable" ? INITIAL_NOTICES[initial.status] : null,
  );

  // 通常の useEffect だと、直後の再読み込みで保存が間に合わないことがあるため、画面に反映した直後に保存する。
  useLayoutEffect(() => {
    if (session.draft === null && session.diagnosis === null) return;
    try {
      store.save(session);
      setNotice((current) => (current === "storage-unavailable" ? null : current));
    } catch (error) {
      console.warn("診断の内容をセッションストレージに保存できない", { error });
      setNotice("storage-unavailable");
    }
  }, [session, store]);

  const startDiagnosis = useCallback(() => {
    setNotice(clearStore(store));
    setSession({ draft: createInitialDraft(), diagnosis: null });
  }, [store]);

  const resetDiagnosis = useCallback(() => {
    setNotice(clearStore(store));
    setSession(EMPTY_SESSION);
  }, [store]);

  const updateDraft = useCallback((update: (draft: InputDraft) => InputDraft) => {
    setSession((current) => (current.draft ? { ...current, draft: update(current.draft) } : current));
  }, []);

  const completeDiagnosis = useCallback((diagnosis: StoredDiagnosisResult) => {
    setSession((current) => ({ ...current, diagnosis }));
  }, []);

  return { session, notice, startDiagnosis, updateDraft, completeDiagnosis, resetDiagnosis };
}
