import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { type InputDraft, setStep } from "../domain/draft";
import { canShowScreen, type HeldContent, HOME_SCREEN, listRestoredScreens, type Screen } from "../domain/screen";
import type { HistoryEntry, NavigationHistory } from "../port/navigationHistory";
import type { StoredSession } from "../port/sessionStore";

/** 画面の移動。ブラウザの戻る・進むと、アプリの中の戻るボタンは、同じ履歴を移動する。 */
export type ScreenNavigation = {
  /** いま出している画面。 */
  readonly screen: Screen;
  /** 画面へ進む。履歴に積む。入力のステップへ進むときは、保持している入力のステップも合わせる。 */
  readonly moveTo: (screen: Screen) => void;
  /** 履歴の一つ前の画面へ戻る。 */
  readonly goBack: () => void;
  /** アプリの最初の画面 (ホーム) まで戻る。 */
  readonly returnToStart: () => void;
  /** true のあいだ、ブラウザの戻る・進むを受け付けず、元の画面に戻す。 */
  readonly setBlocked: (isBlocked: boolean) => void;
};

type InitialHistory = {
  /** 現在のエントリを置き換えるエントリ。 */
  readonly first: HistoryEntry;
  /** first の後ろに積むエントリ。 */
  readonly rest: readonly HistoryEntry[];
};

function describeHeldContent(session: StoredSession): HeldContent {
  return { inputStep: session.draft?.step ?? null, hasDiagnosis: session.diagnosis !== null };
}

/** 始まったときの履歴。履歴の状態を持たないときは、保持した内容から補う。出せない画面の状態を持つときは、ホームにする。 */
function resolveInitialHistory(current: HistoryEntry | null, held: HeldContent): InitialHistory {
  if (current === null) {
    return {
      first: { screen: HOME_SCREEN, depth: 0 },
      rest: listRestoredScreens(held).map((screen, index) => ({ screen, depth: index + 1 })),
    };
  }
  const first = canShowScreen(current.screen, held, false) ? current : { screen: HOME_SCREEN, depth: current.depth };
  return { first, rest: [] };
}

/** 画面の移動を、ブラウザの履歴に合わせて持つ。 */
export function useScreenNavigation(
  history: NavigationHistory,
  session: StoredSession,
  updateDraft: (update: (draft: InputDraft) => InputDraft) => void,
): ScreenNavigation {
  const held = describeHeldContent(session);
  const [entry, setEntry] = useState<HistoryEntry>(() => {
    const initial = resolveInitialHistory(history.readCurrent(), held);
    return initial.rest.at(-1) ?? initial.first;
  });
  const currentEntryRef = useRef(entry);
  const isBlockedRef = useRef(false);
  const isRevertingRef = useRef(false);

  const show = useCallback(
    (next: HistoryEntry) => {
      currentEntryRef.current = next;
      setEntry(next);
      if (next.screen.kind === "input") {
        const { step } = next.screen;
        updateDraft((draft) => setStep(draft, step));
      }
    },
    [updateDraft],
  );

  const applyInitialHistory = useEffectEvent(() => {
    const initial = resolveInitialHistory(history.readCurrent(), held);
    history.replace(initial.first);
    for (const restored of initial.rest) history.push(restored);
    show(initial.rest.at(-1) ?? initial.first);
  });

  const handleHistoryChanged = useEffectEvent((changed: HistoryEntry | null) => {
    if (isRevertingRef.current) {
      isRevertingRef.current = false;
      return;
    }
    const current = currentEntryRef.current;
    if (changed === null) {
      // アドレスバーでの変更などでアプリが置いていないエントリへ移っても画面を変えないため、そのエントリを、いまの画面のエントリに置き換える。
      const adopted = { screen: current.screen, depth: current.depth + 1 };
      history.replace(adopted);
      show(adopted);
      return;
    }
    const isMovingForward = changed.depth > current.depth;
    if (!isBlockedRef.current && canShowScreen(changed.screen, held, isMovingForward)) {
      show(changed);
      return;
    }
    if (isBlockedRef.current || isMovingForward) {
      isRevertingRef.current = true;
      history.go(current.depth - changed.depth);
      return;
    }
    const fallback = { screen: HOME_SCREEN, depth: changed.depth };
    history.replace(fallback);
    show(fallback);
  });

  useEffect(() => {
    applyInitialHistory();
  }, []);

  useEffect(() => history.subscribe(handleHistoryChanged), [history]);

  const moveTo = useCallback(
    (screen: Screen) => {
      const next = { screen, depth: currentEntryRef.current.depth + 1 };
      history.push(next);
      show(next);
    },
    [history, show],
  );

  const goBack = useCallback(() => history.go(-1), [history]);

  const returnToStart = useCallback(() => {
    const { depth } = currentEntryRef.current;
    show({ screen: HOME_SCREEN, depth: 0 });
    history.go(-depth);
  }, [history, show]);

  const setBlocked = useCallback((isBlocked: boolean) => {
    isBlockedRef.current = isBlocked;
  }, []);

  return { screen: entry.screen, moveTo, goBack, returnToStart, setBlocked };
}
