export const OPEN_HOME = "ホーム画面を開く";
export const START = "ホーム画面で、『診断を始める』を押す";
export const OVERVIEW_NEXT = "事業概要で、『次へ →』を押す";
export const SUBMIT = "間接部門で、『診断する』を押す";

const METAL_TASKS =
  "『加工方法を決定する』『工数を見積もり、納期を回答する』『設備・作業を割り当てる』『加工・検査実績を記録する』";

export const METAL_OVERVIEW_INPUTS = [
  "事業概要で、ビジネス『金属加工 — 製造業』を選ぶ",
  "事業概要で、強みの1つ目に『短納期』を入力する",
  `事業概要で、事業部門の業務${METAL_TASKS}を選ぶ`,
] as const;

export const OPEN_RECORD_TASK = "事業部門で、省力化の業務『加工・検査実績を記録する』を開く";

export const METAL_DIVISION_ANSWERS = [
  "事業部門で、価値創出の業務『加工方法を決定する』『工数を見積もり、納期を回答する』『設備・作業を割り当てる』の回答の選択に『わからない・特になし』を選ぶ",
  "事業部門で、省力化の業務『加工・検査実績を記録する』の困りごとに『ない』を選ぶ",
  "事業部門で、『次へ →』を押す",
] as const;

export const HOUSE_OVERVIEW_INPUTS = [
  "事業概要で、ビジネス『住宅建築 — 建設業』を選ぶ",
  "事業概要で、強みの1つ目に『短納期で現場を仕上げられること』を入力する",
  "事業概要で、強みの2つ目に『小さな修繕にも対応すること』を入力する",
  "事業概要で、受注形態『元請』『下請』を選ぶ",
  "事業概要で、事業部門の業務『元請として請負契約を結ぶ』『下請として請負内容を確認する』『現場の工程を管理する』を選ぶ",
] as const;

export const INDIRECT_TASK_NAMES = ["請求・入金確認", "給与計算", "経費精算"] as const;
const INDIRECT_TASKS = INDIRECT_TASK_NAMES.map((name) => `『${name}』`).join("");

export const SELECT_INDIRECT_TASKS = `間接部門で、間接業務${INDIRECT_TASKS}を選ぶ`;
export const ANSWER_INDIRECT_TASKS_AS_NO_ISSUE = `間接部門で、間接業務${INDIRECT_TASKS}の困りごとに『ない』を選ぶ`;

export const OPEN_RESULT_WITHOUT_INDIRECT_TASKS = [
  START,
  ...METAL_OVERVIEW_INPUTS,
  OVERVIEW_NEXT,
  ...METAL_DIVISION_ANSWERS,
  SUBMIT,
] as const;

export const OPEN_INDIRECT = [START, ...METAL_OVERVIEW_INPUTS, OVERVIEW_NEXT, ...METAL_DIVISION_ANSWERS] as const;

export const OPEN_RESULT = [
  ...OPEN_INDIRECT,
  SELECT_INDIRECT_TASKS,
  ANSWER_INDIRECT_TASKS_AS_NO_ISSUE,
  SUBMIT,
] as const;
