import { env } from "cloudflare:workers";
import { API_PATHS, type DiagnoseRequest, type DiagnoseResponse } from "@uchino-dx/api-contract";
import { expect } from "vitest";
import worker from "../main";

const BASE_URL = "https://uchino-dx.test";
const CLIENT_ADDRESS_HEADER = "cf-connecting-ip";
const DEFAULT_CLIENT_ADDRESS = "203.0.113.1";
const DEFAULT_DAILY_LIMIT = 1000;

/** API を呼ぶときの指定。接続元のアドレスは 203.0.113.1、利用上限は全体も接続元ごとも 1000 回を既定にする。 */
export type ApiCallOptions = {
  readonly clientAddress?: string;
  readonly totalLimit?: number;
  readonly perClientLimit?: number;
};

async function sendRequest(path: string, init: RequestInit, options: ApiCallOptions): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set(CLIENT_ADDRESS_HEADER, options.clientAddress ?? DEFAULT_CLIENT_ADDRESS);
  const request = new Request(`${BASE_URL}${path}`, { ...init, headers }) as Request<
    unknown,
    IncomingRequestCfProperties
  >;
  return worker.fetch(request, {
    ...env,
    DAILY_AI_OPERATION_LIMIT_TOTAL: String(options.totalLimit ?? DEFAULT_DAILY_LIMIT),
    DAILY_AI_OPERATION_LIMIT_PER_CLIENT: String(options.perClientLimit ?? DEFAULT_DAILY_LIMIT),
  } as Env);
}

/** Worker の API を GET で呼ぶ。 */
export function getApi(path: string): Promise<Response> {
  return sendRequest(path, { method: "GET" }, {});
}

/** Worker の API を、JSON の本文を指定して POST で呼ぶ。 */
export function postApi(path: string, body: unknown, options: ApiCallOptions = {}): Promise<Response> {
  const init = { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) };
  return sendRequest(path, init, options);
}

/** 診断送信 API を呼び、成功した応答の本文を返す。 */
export async function requestDiagnosis(request: DiagnoseRequest): Promise<DiagnoseResponse> {
  const response = await postApi(API_PATHS.diagnoses, request);
  expect(response.status).toBe(200);
  return response.json<DiagnoseResponse>();
}
