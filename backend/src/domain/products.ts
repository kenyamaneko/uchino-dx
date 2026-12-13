/** ビジネス別製品。ビジネスごとに登録された製品と、その機能の概要と根拠URL。 */
export type BusinessProduct = {
  readonly productId: string;
  readonly name: string;
  readonly referenceUrl: string;
  readonly capabilitySummary: string;
  readonly evidenceUrls: readonly string[];
};

/** 間接部門向けの候補製品。同じ製品が市場分類ごとに別の行で載る。 */
export type IndirectProduct = {
  readonly productId: string;
  readonly name: string;
  readonly referenceUrl: string;
  readonly indirectProductCategoryName: string;
  readonly capabilitySummary: string;
  readonly evidenceUrl: string;
};
