import type { FormGroup } from "@uchino-dx/api-contract";

export const APP_TITLE_LINES = ["で、結局うちのDXは", "何をすればいいんですか？"] as const;

export const APP_TITLE = APP_TITLE_LINES.join("");

export const INPUT_STEP_NAMES = ["事業概要", "事業部門", "間接部門", "コスト"] as const;

export const FORM_GROUP_LABELS: Record<FormGroup, string> = {
  sales: "販売形態",
  contract: "受注形態",
};

export { SYSTEMIZATION_SCORE_MAX } from "@uchino-dx/api-contract";

export const CORENESS_MAX = 3;
