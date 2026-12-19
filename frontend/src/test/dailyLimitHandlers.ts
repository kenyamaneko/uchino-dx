import { API_ERROR_STATUS, API_PATHS, type DailyLimitStatusResponse } from "@uchino-dx/api-contract";
import { HttpResponse, http } from "msw";
import { vi } from "vitest";
import { dailyLimitStatusFailureFixture } from "./dailyLimitFixtures";
import { createDeferred } from "./deferred";
import { dailyLimitStatusFixture } from "./fixtures";
import { server } from "./mockServer";

/** 利用上限の確認に、指定した応答を返す。 */
export function respondToDailyLimitStatusWith(response: DailyLimitStatusResponse): void {
  server.use(http.get(API_PATHS.dailyLimitStatus, () => HttpResponse.json(response)));
}

/** 利用上限の確認を、ステータス 500 のエラーにする。失敗の警告ログは、テストの出力に混ざらないよう出力しない。 */
export function failDailyLimitStatus(): void {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  server.use(
    http.get(API_PATHS.dailyLimitStatus, () =>
      HttpResponse.json(dailyLimitStatusFailureFixture, { status: API_ERROR_STATUS.internal_error }),
    ),
  );
}

/** 利用上限の確認の応答を、返す時点をテストが決められるようにする。返した応答は、上限に達していないことを示す。 */
export function holdDailyLimitStatus(): { readonly release: () => void } {
  const released = createDeferred();
  server.use(
    http.get(API_PATHS.dailyLimitStatus, async () => {
      await released.promise;
      return HttpResponse.json(dailyLimitStatusFixture);
    }),
  );
  return { release: () => released.resolve() };
}
