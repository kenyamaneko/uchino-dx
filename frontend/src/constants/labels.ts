import type { FormGroup } from "@uchino-dx/api-contract";

export const APP_TITLE = "で、結局うちのDXは何をすればいいんですか？";

export const INPUT_STEP_NAMES = ["事業概要", "事業部門", "間接部門"] as const;

export const FORM_GROUP_LABELS: Record<FormGroup, string> = {
  sales: "販売形態",
  contract: "受注形態",
};

export const SYSTEMIZATION_SCORE_MAX = 30;

export const CORENESS_MAX = 3;
