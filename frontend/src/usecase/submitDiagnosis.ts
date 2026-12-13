import type { DiagnoseResponse, ProcessLink } from "@uchino-dx/api-contract";
import type { InputDraft } from "../domain/draft";
import type { SelectedTasks } from "../domain/progress";
import type { DiagnosisApi } from "../port/diagnosisApi";

/** 診断の結果。links は、プロセスのつながりを読み取れなかったとき null。 */
export type SubmittedDiagnosisResult = {
  readonly response: DiagnoseResponse;
  readonly links: readonly ProcessLink[] | null;
};

/**
 * 診断を送り、続けてプロセスのつながりを読み取る。
 * 診断の送信に失敗したときは投げる。プロセスのつながりだけが失敗したときは、つながりを除いた結果を返す。
 */
export async function submitDiagnosis(params: {
  readonly api: DiagnosisApi;
  readonly draft: InputDraft;
  readonly tasks: SelectedTasks;
}): Promise<SubmittedDiagnosisResult> {
  const { api, draft, tasks } = params;
  const response = await api.diagnose(draft, tasks);
  try {
    const links = await api.readProcessLinks(draft, tasks);
    return { response, links };
  } catch (error) {
    console.warn("プロセスのつながりを読み取れなかった", { error });
    return { response, links: null };
  }
}
