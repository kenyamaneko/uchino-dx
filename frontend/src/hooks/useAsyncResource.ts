import { useCallback, useEffect, useRef, useState } from "react";
import { describeFailure } from "../domain/apiError";

/** 読み込みの状態。key が null のあいだは idle。 */
export type ResourceState<T> =
  | { readonly status: "idle" }
  | { readonly status: "loading" }
  | { readonly status: "loaded"; readonly data: T }
  | { readonly status: "failed"; readonly message: string };

/**
 * 非同期に取得する値の、読み込み中・読み込めた・失敗の状態を持つ。取得する対象が変わるたびに読み込み直す。
 */
export function useAsyncResource<T>(
  key: string | null,
  load: () => Promise<T>,
): { readonly state: ResourceState<T>; readonly reload: () => void } {
  const [state, setState] = useState<ResourceState<T>>(key === null ? { status: "idle" } : { status: "loading" });
  const [reloadCount, setReloadCount] = useState(0);
  const latestRequest = useRef(0);
  const loadRef = useRef(load);
  loadRef.current = load;

  // biome-ignore lint/correctness/useExhaustiveDependencies: key と reloadCount が変わったときだけ読み込み直す
  useEffect(() => {
    // 先に送った読み込みの応答が遅れて届いても、後の結果を上書きしないため、最後に送った読み込みの応答だけを反映する。
    latestRequest.current += 1;
    const request = latestRequest.current;
    if (key === null) {
      setState({ status: "idle" });
      return;
    }
    setState({ status: "loading" });
    loadRef
      .current()
      .then((data) => {
        if (request === latestRequest.current) setState({ status: "loaded", data });
      })
      .catch((error: unknown) => {
        if (request !== latestRequest.current) return;
        console.warn("読み込みに失敗した", { key, error });
        setState({ status: "failed", message: describeFailure(error) });
      });
  }, [key, reloadCount]);

  const reload = useCallback(() => setReloadCount((count) => count + 1), []);
  return { state, reload };
}
