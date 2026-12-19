import type {
  BusinessChoicesResponse,
  DailyLimitStatusResponse,
  DiagnoseResponse,
  DiagnosisInputResponse,
  GeneratedQuestion,
  IndirectTaskItem,
  ProcessLink,
} from "@uchino-dx/api-contract";
import type { InputDraft } from "../domain/draft";
import type { SelectedTasks } from "../domain/progress";

/** バックエンドの診断 API。失敗したときは ApiRequestError を投げる。 */
export interface DiagnosisApi {
  getBusinessChoices(): Promise<BusinessChoicesResponse>;
  getDiagnosisInput(businessId: string): Promise<DiagnosisInputResponse>;
  getIndirectTasks(): Promise<readonly IndirectTaskItem[]>;
  generateQuestions(
    draft: InputDraft,
    valueCreationProcessIds: readonly string[],
  ): Promise<readonly GeneratedQuestion[]>;
  diagnose(draft: InputDraft, tasks: SelectedTasks): Promise<DiagnoseResponse>;
  readProcessLinks(draft: InputDraft, tasks: SelectedTasks): Promise<readonly ProcessLink[]>;
  /** AI を呼ぶ操作を、いま1回行えるかを確かめる。操作の回数は増えない。 */
  getDailyLimitStatus(): Promise<DailyLimitStatusResponse>;
}
