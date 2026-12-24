/** 質問への回答。自由記述（100文字以内）か、「工夫は特にない」。 */
export type Answer = { readonly kind: "text"; readonly text: string } | { readonly kind: "unknown" };

/** 価値創出のプロセスで、強み1つに対する質問と回答。question は質問生成 API が返した質問文。 */
export type StrengthAnswer = {
  readonly strength: string;
  readonly question: string;
  readonly answer: Answer;
};

/** 困りごと。「ある」のときだけ詳細（100文字以内、空でもよい）を持つ。 */
export type Issue = { readonly hasIssue: false } | { readonly hasIssue: true; readonly detail: string };

/**
 * システム化状況。3つの割合は10%刻みの整数で、合計は100。
 * systemPercent が0のとき、usesDataAnalysis と usesDataLinkage は false。
 */
export type Systemization = {
  readonly paperAndVerbalPercent: number;
  readonly spreadsheetPercent: number;
  readonly systemPercent: number;
  readonly usesDataAnalysis: boolean;
  readonly usesDataLinkage: boolean;
};
