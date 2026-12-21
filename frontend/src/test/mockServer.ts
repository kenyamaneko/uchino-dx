import {
  API_PATHS,
  type ApiErrorCode,
  type ApiErrorResponse,
  type DailyLimitStatusResponse,
  type ReadProcessLinksResponse,
} from "@uchino-dx/api-contract";
import { HttpResponse, http } from "msw";
import { setupServer } from "msw/node";
import { createBusinessChoicesHandler, createIndirectTasksHandler } from "./masterAResponses";

const dailyLimitStatus: DailyLimitStatusResponse = { hasReachedDailyLimit: false };
const processLinks: ReadProcessLinksResponse = { links: [] };

/** 通信の境界のモック。テストごとに server.use で差し替える。 */
export const server = setupServer(
  createBusinessChoicesHandler(),
  createIndirectTasksHandler(),
  http.get(API_PATHS.dailyLimitStatus, () => HttpResponse.json(dailyLimitStatus)),
  http.post(API_PATHS.processLinks, () => HttpResponse.json(processLinks)),
);

/** エラー応答を作る。 */
export function createErrorResponse(code: ApiErrorCode, message: string, status: number): Response {
  const body: ApiErrorResponse = { error: { code, message } };
  return HttpResponse.json(body, { status });
}
