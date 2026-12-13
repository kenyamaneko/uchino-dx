import type { ReactNode } from "react";

/** 操作の結果や読み込み中であることを、スクリーンリーダーに通知する文。エラーは、すぐ読み上げられるようにする。 */
export function StatusMessage(props: { readonly children: ReactNode; readonly tone?: "error" | "info" }) {
  const isError = props.tone === "error";
  return (
    <p role={isError ? "alert" : "status"} className={isError ? "message message--error" : "message"}>
      {props.children}
    </p>
  );
}
