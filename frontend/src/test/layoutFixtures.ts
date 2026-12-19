import type { Page } from "@playwright/test";
import { API_ERROR_STATUS, API_PATHS, buildDiagnosisInputPath, type DiagnoseResponse } from "@uchino-dx/api-contract";
import { SESSION_STORAGE_KEY } from "../constants/storage";
import {
  BAKERY_BUSINESS_ID,
  bakeryDiagnosisInputFixture,
  buildQuestionsFixture,
  businessChoicesFixture,
  dailyLimitStatusFixture,
  diagnoseResponseFixture,
  HOUSE_BUSINESS_ID,
  houseDiagnosisInputFixture,
  indirectTasksFixture,
  METAL_BUSINESS_ID,
  metalDiagnosisInputFixture,
  processLinksFixture,
} from "./fixtures";

export const CONTROL_SELECTOR = "label, fieldset, section, button, input:not([type=range]), select, textarea";

const diagnosisInputByBusinessId: Record<string, unknown> = {
  [METAL_BUSINESS_ID]: metalDiagnosisInputFixture,
  [HOUSE_BUSINESS_ID]: houseDiagnosisInputFixture,
  [BAKERY_BUSINESS_ID]: bakeryDiagnosisInputFixture,
};

/** API の応答の差し替え。 */
export type MockApiOptions = {
  /** 診断送信に返すステータス。200 以外のときは、AI を使えないエラー応答を返す。 */
  readonly diagnoseStatus?: number;
  /** 診断送信に返す応答。省略すると、既定の診断の応答を返す。 */
  readonly diagnoseResponse?: DiagnoseResponse;
  /** true のとき、プロセスのつながりの読み取りに、AI を使えないエラー応答を返す。 */
  readonly isProcessLinksFailing?: boolean;
};

export const AI_UNAVAILABLE_MESSAGE =
  "AIによる処理に失敗しました。入力内容は残っています。時間をおいて、もう一度お試しください";

/** ブラウザの API の通信を、固定の応答に差し替える。 */
export async function mockApi(page: Page, options: MockApiOptions = {}): Promise<void> {
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (pathname === API_PATHS.businessChoices) return route.fulfill({ json: businessChoicesFixture });
    if (pathname === API_PATHS.indirectTasks) return route.fulfill({ json: indirectTasksFixture });
    if (pathname === API_PATHS.dailyLimitStatus) return route.fulfill({ json: dailyLimitStatusFixture });
    if (pathname === API_PATHS.questions) {
      const { strengths } = request.postDataJSON() as { strengths: string[] };
      return route.fulfill({ json: buildQuestionsFixture(strengths[0] ?? "") });
    }
    if (pathname === API_PATHS.processLinks) {
      if (options.isProcessLinksFailing) {
        return route.fulfill({
          status: API_ERROR_STATUS.ai_unavailable,
          json: { error: { code: "ai_unavailable", message: AI_UNAVAILABLE_MESSAGE } },
        });
      }
      return route.fulfill({ json: processLinksFixture });
    }
    if (pathname === API_PATHS.diagnoses) {
      if (options.diagnoseStatus && options.diagnoseStatus !== 200) {
        return route.fulfill({
          status: options.diagnoseStatus,
          json: { error: { code: "ai_unavailable", message: AI_UNAVAILABLE_MESSAGE } },
        });
      }
      return route.fulfill({ json: options.diagnoseResponse ?? diagnoseResponseFixture });
    }
    const body = Object.entries(diagnosisInputByBusinessId).find(([id]) => pathname === buildDiagnosisInputPath(id));
    if (body) return route.fulfill({ json: body[1] });
    return route.fulfill({ status: 404, json: { error: { code: "internal_error", message: "モックに無い API" } } });
  });
}

/** 保存した内容を、そのままの文字列で入れる。壊れた内容の再現に使う。 */
export async function seedRawSession(page: Page, raw: string): Promise<void> {
  await page.addInitScript(
    ([key, stored]) => window.sessionStorage.setItem(key as string, stored as string),
    [SESSION_STORAGE_KEY, raw],
  );
}
