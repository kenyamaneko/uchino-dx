/** 業務の流れとして前後につながる、起点と終点の固有プロセスの組。 */
export type ProcessLink = {
  readonly fromProcessId: string;
  readonly toProcessId: string;
};
