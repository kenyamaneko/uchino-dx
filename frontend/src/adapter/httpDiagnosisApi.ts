import {
  API_PATHS,
  type ApiErrorResponse,
  type BusinessChoicesResponse,
  buildDiagnosisInputPath,
  type DailyLimitStatusResponse,
  type DiagnoseResponse,
  type DiagnosisInputResponse,
  type GenerateQuestionsResponse,
  type IndirectTasksResponse,
  type ReadProcessLinksResponse,
} from "@uchino-dx/api-contract";
import { MESSAGES } from "../constants/messages";
import { ApiRequestError } from "../domain/apiError";
import type { DiagnosisApi } from "../port/diagnosisApi";
import {
  buildDiagnoseRequest,
  buildGenerateQuestionsRequest,
  buildReadProcessLinksRequest,
} from "./diagnosisRequestMapper";

const JSON_HEADERS = { "Content-Type": "application/json" };

async function toRequestError(response: Response): Promise<ApiRequestError> {
  try {
    const body = (await response.json()) as ApiErrorResponse;
    return new ApiRequestError(body.error.code, body.error.message);
  } catch (error) {
    return new ApiRequestError("internal_error", MESSAGES.unexpectedFailed, { cause: error });
  }
}

async function sendRequest<Response_>(path: string, init?: RequestInit): Promise<Response_> {
  let response: Response;
  try {
    response = await fetch(path, init);
  } catch (error) {
    throw new ApiRequestError("network_failed", MESSAGES.networkFailed, { cause: error });
  }
  if (!response.ok) throw await toRequestError(response);
  return (await response.json()) as Response_;
}

function buildPostInit(body: unknown): RequestInit {
  return { method: "POST", headers: JSON_HEADERS, body: JSON.stringify(body) };
}

/** 同一オリジンの診断 API を fetch で呼ぶ。 */
export function createHttpDiagnosisApi(): DiagnosisApi {
  return {
    getBusinessChoices: () => sendRequest<BusinessChoicesResponse>(API_PATHS.businessChoices),
    getDiagnosisInput: (businessId) => sendRequest<DiagnosisInputResponse>(buildDiagnosisInputPath(businessId)),
    getIndirectTasks: async () => (await sendRequest<IndirectTasksResponse>(API_PATHS.indirectTasks)).indirectTasks,
    generateQuestions: async (draft, valueCreationProcessIds) => {
      const request = buildGenerateQuestionsRequest(draft, valueCreationProcessIds);
      return (await sendRequest<GenerateQuestionsResponse>(API_PATHS.questions, buildPostInit(request))).questions;
    },
    diagnose: async (draft, tasks) => {
      const request = buildDiagnoseRequest(draft, tasks);
      return sendRequest<DiagnoseResponse>(API_PATHS.diagnoses, buildPostInit(request));
    },
    readProcessLinks: async (draft, tasks) => {
      const request = buildReadProcessLinksRequest(draft, tasks);
      return (await sendRequest<ReadProcessLinksResponse>(API_PATHS.processLinks, buildPostInit(request))).links;
    },
    getDailyLimitStatus: () => sendRequest<DailyLimitStatusResponse>(API_PATHS.dailyLimitStatus),
  };
}
