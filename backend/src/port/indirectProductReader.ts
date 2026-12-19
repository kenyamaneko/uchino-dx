import type { IndirectProduct } from "../domain/products";

/** 間接部門向けの候補製品を読み取る。削除済みの行は返さない。 */
export interface IndirectProductReader {
  listIndirectProducts(): Promise<IndirectProduct[]>;
}
