import { cleanup, configure } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, vi } from "vitest";
import { receivedBodies, server } from "./mockServer";

const ASYNC_UTIL_TIMEOUT_MS = 5000;

// 負荷の高い実行（CI や他のテストと並行）でも、画面が更新されるまで待てる長さにする。
configure({ asyncUtilTimeout: ASYNC_UTIL_TIMEOUT_MS });

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  server.resetHandlers();
  window.sessionStorage.clear();
  receivedBodies.questions.length = 0;
  receivedBodies.diagnoses.length = 0;
  receivedBodies.processLinks.length = 0;
});

afterAll(() => server.close());
