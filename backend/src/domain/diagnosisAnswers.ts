/** 質問への回答。自由記述か、「わからない・特になし」。 */
export type Answer = { readonly kind: "text"; readonly text: string } | { readonly kind: "unknown" };

/** 価値創出のプロセスで、強み1つに対する質問と回答。 */
export type StrengthAnswer = {
  readonly strength: string;
  readonly question: string;
  readonly answer: Answer;
};

/** 困りごと。「ある」のときだけ詳細を持つ。 */
export type Issue = { readonly hasIssue: false } | { readonly hasIssue: true; readonly detail: string };

/** 専任人数・兼任人数と時間配分。空欄は undefined。 */
export type Workload = {
  readonly dedicatedCount: number | undefined;
  readonly concurrentCount: number | undefined;
  readonly concurrentTimeSharePercent: number | undefined;
};

/** システム化状況。3つの割合は10%刻みで合計100%。 */
export type Systemization = {
  readonly paperAndVerbalPercent: number;
  readonly spreadsheetPercent: number;
  readonly systemPercent: number;
  readonly usesDataAnalysis: boolean;
  readonly usesDataLinkage: boolean;
};

/** 価値創出の固有プロセスの回答。answers は、質問を表示できた強みの回答だけを持つ。質問を表示できた強みが無いときは、空になる。 */
export type ValueCreationProcessAnswer = {
  readonly processId: string;
  readonly answers: readonly StrengthAnswer[];
  readonly systemization: Systemization;
};

/** 省力化の固有プロセスの回答。 */
export type LaborSavingProcessAnswer = {
  readonly processId: string;
  readonly issue: Issue;
  readonly workload: Workload;
  readonly systemization: Systemization;
};

/** 間接業務の回答。 */
export type IndirectTaskAnswer = {
  readonly indirectTaskId: string;
  readonly issue: Issue;
  readonly workload: Workload;
  readonly systemization: Systemization;
};

/** 診断の送信内容。 */
export type DiagnosisAnswers = {
  readonly businessId: string;
  readonly selectedFormIds: readonly string[];
  readonly strengths: readonly string[];
  readonly valueCreationProcesses: readonly ValueCreationProcessAnswer[];
  readonly laborSavingProcesses: readonly LaborSavingProcessAnswer[];
  readonly indirectTasks: readonly IndirectTaskAnswer[];
};
