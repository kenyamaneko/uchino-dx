import type { StrengthAnswer, Systemization } from "./answers";

/** 価値創出のプロセスの、強みの回答とシステム化状況。 */
export type ValueCreationProcessForLinks = {
  readonly processId: string;
  readonly answers: readonly StrengthAnswer[];
  readonly systemization: Systemization;
};

/** 省力化の固有プロセスのシステム化状況。 */
export type LaborSavingProcessForLinks = {
  readonly processId: string;
  readonly systemization: Systemization;
};

/** プロセスのつながりの読み取り API のリクエスト。回答された固有プロセスだけを渡す。 */
export type ReadProcessLinksRequest = {
  readonly businessId: string;
  readonly valueCreationProcesses: readonly ValueCreationProcessForLinks[];
  readonly laborSavingProcesses: readonly LaborSavingProcessForLinks[];
};

/** 業務の流れとして前後につながる、起点と終点の固有プロセスの組。 */
export type ProcessLink = {
  readonly fromProcessId: string;
  readonly toProcessId: string;
};

/**
 * プロセスのつながりの読み取り API の応答。
 * 回答に含まれないプロセスIDを含む組は、画面側で捨てる。
 */
export type ReadProcessLinksResponse = {
  readonly links: readonly ProcessLink[];
};
