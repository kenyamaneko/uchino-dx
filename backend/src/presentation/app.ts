import {
  API_PATH_PATTERN,
  API_PATHS,
  type BusinessChoicesResponse,
  type DiagnosisInputResponse,
  type GenerateQuestionsResponse,
  type IndirectTasksResponse,
  REQUEST_BODY_MAX_BYTES,
  type ReadProcessLinksResponse,
} from "@uchino-dx/api-contract";
import { type Context, Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { z } from "zod";
import {
  AiOutputInvalidError,
  AiUnavailableError,
  BusinessNotFoundError,
  DailyLimitReachedError,
  InvalidDiagnosisRequestError,
} from "../domain/errors";
import type { Diagnose } from "../usecase/diagnose";
import type { GenerateQuestions } from "../usecase/generateQuestions";
import type { GetBusinessChoices } from "../usecase/getBusinessChoices";
import type { GetDailyLimitStatus } from "../usecase/getDailyLimitStatus";
import type { GetDiagnosisInput } from "../usecase/getDiagnosisInput";
import type { ListIndirectTasks } from "../usecase/listIndirectTasks";
import type { ReadProcessLinks } from "../usecase/readProcessLinks";
import { logError } from "../utils/logger";
import { InvalidRequestError, respondWithError, toDailyLimitReachedCode } from "./errorResponse";
import { toDiagnosisAnswers } from "./requestMapper";
import { diagnoseRequestSchema, generateQuestionsRequestSchema, readProcessLinksRequestSchema } from "./requestSchemas";
import { toDailyLimitStatusResponse, toDiagnoseResponse } from "./responseMapper";

/** API が呼び出す操作。 */
export type Usecases = {
  readonly getBusinessChoices: GetBusinessChoices;
  readonly getDiagnosisInput: GetDiagnosisInput;
  readonly listIndirectTasks: ListIndirectTasks;
  readonly generateQuestions: GenerateQuestions;
  readonly readProcessLinks: ReadProcessLinks;
  readonly diagnose: Diagnose;
  readonly getDailyLimitStatus: GetDailyLimitStatus;
};

const CLIENT_ADDRESS_HEADER = "cf-connecting-ip";

const DIAGNOSIS_INFORMATION_READ_FAILED_MESSAGE =
  "診断に必要な情報を取得できませんでした。時間をおいて再度お試しください";

async function parseRequestBody<T>(c: Context, schema: z.ZodType<T>): Promise<T> {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch (error) {
    throw new InvalidRequestError([{ path: "", message: `JSONとして読み取れません: ${String(error)}` }]);
  }
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new InvalidRequestError(
      result.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
    );
  }
  return result.data;
}

function readClientAddress(c: Context): string {
  const clientAddress = c.req.header(CLIENT_ADDRESS_HEADER);
  if (clientAddress === undefined || clientAddress === "") {
    throw new Error(`リクエストに接続元のアドレス（${CLIENT_ADDRESS_HEADER}）が無い`);
  }
  return clientAddress;
}

/** 診断の API を組み立てる。 */
export function createApp(usecases: Usecases): Hono {
  const app = new Hono();

  app.use(
    API_PATH_PATTERN,
    bodyLimit({
      maxSize: REQUEST_BODY_MAX_BYTES,
      onError: (c) => respondWithError(c, "payload_too_large"),
    }),
  );

  app.get(API_PATHS.businessChoices, async (c) => {
    const response: BusinessChoicesResponse = await usecases.getBusinessChoices();
    return c.json(response);
  });

  app.get(API_PATHS.diagnosisInput, async (c) => {
    const response: DiagnosisInputResponse = await usecases.getDiagnosisInput(c.req.param("businessId"));
    return c.json(response);
  });

  app.get(API_PATHS.indirectTasks, async (c) => {
    const response: IndirectTasksResponse = { indirectTasks: await usecases.listIndirectTasks() };
    return c.json(response);
  });

  app.get(API_PATHS.dailyLimitStatus, async (c) => {
    return c.json(toDailyLimitStatusResponse(await usecases.getDailyLimitStatus(readClientAddress(c))));
  });

  app.post(API_PATHS.questions, async (c) => {
    const request = await parseRequestBody(c, generateQuestionsRequestSchema);
    const response: GenerateQuestionsResponse = {
      questions: await usecases.generateQuestions(request, readClientAddress(c)),
    };
    return c.json(response);
  });

  app.post(API_PATHS.processLinks, async (c) => {
    const request = await parseRequestBody(c, readProcessLinksRequestSchema);
    const response: ReadProcessLinksResponse = {
      links: await usecases.readProcessLinks(request, readClientAddress(c)),
    };
    return c.json(response);
  });

  app.post(API_PATHS.diagnoses, async (c) => {
    const request = await parseRequestBody(c, diagnoseRequestSchema);
    const result = await usecases.diagnose(toDiagnosisAnswers(request), readClientAddress(c));
    return c.json(toDiagnoseResponse(result));
  });

  app.onError((error, c) => {
    if (error instanceof InvalidRequestError) return respondWithError(c, "invalid_request", { fields: error.fields });
    if (error instanceof InvalidDiagnosisRequestError) {
      return respondWithError(c, "invalid_request", {
        message: "選んだ内容が現在の選択肢と合いません。事業概要から選び直して、もう一度お試しください",
      });
    }
    if (error instanceof BusinessNotFoundError) return respondWithError(c, "business_not_found");
    if (error instanceof DailyLimitReachedError) {
      return respondWithError(c, toDailyLimitReachedCode(error.scope));
    }
    const context = { method: c.req.method, path: c.req.path };
    if (error instanceof AiUnavailableError) {
      logError("AI を呼び出せなかった", context, error);
      return respondWithError(c, "ai_unavailable");
    }
    if (error instanceof AiOutputInvalidError) {
      logError("AI の出力を検証できなかった", context, error);
      return respondWithError(c, "ai_output_invalid");
    }
    logError("リクエストの処理に失敗した", context, error);
    if (c.req.method === "GET")
      return respondWithError(c, "internal_error", { message: DIAGNOSIS_INFORMATION_READ_FAILED_MESSAGE });
    return respondWithError(c, "internal_error");
  });

  return app;
}
