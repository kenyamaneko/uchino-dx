import { MASTER_B_IDS } from "./diagnosisMasterB";

const { a, b, c, d, e } = MASTER_B_IDS.product;

/** テスト用の診断マスター B の製品ごとの、登録済みの根拠URLを挙げて「適合する」とする AI の判定。 */
export const FITS_A = { productId: a, fit: "fits", evidenceUrls: ["https://example.com/evidence/a1"] } as const;
export const FITS_B = { productId: b, fit: "fits", evidenceUrls: ["https://example.com/evidence/b"] } as const;
export const FITS_C = { productId: c, fit: "fits", evidenceUrls: ["https://example.com/evidence/c"] } as const;
export const FITS_D = { productId: d, fit: "fits", evidenceUrls: ["https://example.com/evidence/d"] } as const;
export const FITS_E = { productId: e, fit: "fits", evidenceUrls: ["https://example.com/evidence/e1"] } as const;
