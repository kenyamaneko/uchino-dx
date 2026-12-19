import {
  API_ERROR_STATUS,
  API_PATHS,
  type ApiErrorCode,
  type ApiErrorResponse,
  buildDiagnosisInputPath,
  type DiagnoseResponse,
} from "@uchino-dx/api-contract";
import { type DefaultBodyType, HttpResponse, type HttpResponseResolver, http } from "msw";
import { setupServer } from "msw/node";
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

export const receivedBodies = {
  questions: [] as unknown[],
  diagnoses: [] as unknown[],
  processLinks: [] as unknown[],
};

const diagnosisInputByBusinessId = {
  [METAL_BUSINESS_ID]: metalDiagnosisInputFixture,
  [HOUSE_BUSINESS_ID]: houseDiagnosisInputFixture,
  [BAKERY_BUSINESS_ID]: bakeryDiagnosisInputFixture,
} as const;

/** エラー応答を作る。 */
export function createErrorResponse(code: ApiErrorCode, message: string, status: number): Response {
  const body: ApiErrorResponse = { error: { code, message } };
  return HttpResponse.json(body, { status });
}

const resolveQuestionsRequest: HttpResponseResolver<never, DefaultBodyType> = async ({ request }) => {
  const body = (await request.json()) as { strengths: string[] };
  receivedBodies.questions.push(body);
  return HttpResponse.json(buildQuestionsFixture(body.strengths[0] ?? ""));
};

/** 既定の応答。テストごとに server.use で差し替える。 */
export function createDefaultHandlers() {
  return [
    http.get(API_PATHS.businessChoices, () => HttpResponse.json(businessChoicesFixture)),
    http.get(API_PATHS.indirectTasks, () => HttpResponse.json(indirectTasksFixture)),
    http.get(API_PATHS.dailyLimitStatus, () => HttpResponse.json(dailyLimitStatusFixture)),
    ...Object.entries(diagnosisInputByBusinessId).map(([businessId, body]) =>
      http.get(buildDiagnosisInputPath(businessId), () => HttpResponse.json(body)),
    ),
    http.post(API_PATHS.questions, resolveQuestionsRequest),
    http.post(API_PATHS.diagnoses, async ({ request }) => {
      receivedBodies.diagnoses.push(await request.json());
      return HttpResponse.json(diagnoseResponseFixture);
    }),
    http.post(API_PATHS.processLinks, async ({ request }) => {
      receivedBodies.processLinks.push(await request.json());
      return HttpResponse.json(processLinksFixture);
    }),
  ];
}

export const server = setupServer(...createDefaultHandlers());

/** 診断の送信に、指定した応答を返す。 */
export function respondToDiagnosesWith(response: DiagnoseResponse): void {
  server.use(http.post(API_PATHS.diagnoses, () => HttpResponse.json(response)));
}

/** プロセスのつながりの読み取りを、AI を利用できないエラーにする。 */
export function failProcessLinksReading(): void {
  server.use(
    http.post(API_PATHS.processLinks, () =>
      createErrorResponse("ai_unavailable", "AIによる処理に失敗しました", API_ERROR_STATUS.ai_unavailable),
    ),
  );
}
