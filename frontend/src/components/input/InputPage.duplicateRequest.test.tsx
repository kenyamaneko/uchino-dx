import { screen, waitFor } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { API_PATHS } from "@uchino-dx/api-contract";
import { HttpResponse, http } from "msw";
import { describe, expect } from "vitest";
import { createDeferred } from "../../test/deferred";
import { checkOption, clickNext, enterStrength, selectBusiness, startDiagnosis } from "../../test/inputOperations";
import {
  blendQuestionsResponse,
  createBoardDiagnosisInputHandler,
  createBusinessChoicesHandler,
  createIndirectTasksHandler,
  shippingWithoutIssueResponse,
} from "../../test/masterAResponses";
import { server } from "../../test/mockServer";
import { renderApp } from "../../test/renderApp";
import { defineCase } from "../../test/testCase";

const QUESTION = /配合を決めるのプロセスで、均一な品質のために何を工夫していますか/;

function renderAppWithRecordedRequests(responseReleased: Promise<void> = Promise.resolve()) {
  const receivedQuestions: unknown[] = [];
  const receivedDiagnoses: unknown[] = [];
  server.use(
    createBusinessChoicesHandler(),
    createBoardDiagnosisInputHandler(),
    createIndirectTasksHandler(),
    http.post(API_PATHS.questions, async ({ request }) => {
      receivedQuestions.push(await request.json());
      await responseReleased;
      return HttpResponse.json(blendQuestionsResponse);
    }),
    http.post(API_PATHS.diagnoses, async ({ request }) => {
      receivedDiagnoses.push(await request.json());
      await responseReleased;
      return HttpResponse.json(shippingWithoutIssueResponse);
    }),
  );
  const { user } = renderApp();
  return { user, receivedQuestions, receivedDiagnoses };
}

async function completeBoardOverview(user: UserEvent, processName: string): Promise<void> {
  await startDiagnosis(user);
  await selectBusiness(user, "テストボード製造 — 製造業");
  await checkOption(user, processName);
  await enterStrength(user, "1つ目（必須）", "均一な品質");
}

describe("[クリティカルテスト]課金・消費処理の重複防止", () => {
  defineCase(
    {
      steps: [
        {
          Given: "質問の生成に時間がかかるとき",
          When: [
            "ホーム画面で「診断を始める」を押す",
            "事業概要の「小分類」で「テストボード製造 — 製造業」を選ぶ",
            "事業概要で「配合を決める」を選ぶ",
            "事業概要の「1つ目（必須）」に「均一な品質」を入力する",
            "事業概要で「次へ →」を押す",
            "質問の生成中に、事業概要で「次へ →」を押す",
            "事業概要で質問の生成が終わるまで待つ",
          ],
          Then: "事業部門に質問「配合を決めるのプロセスで、均一な品質のために何を工夫していますか」が表示され、バックエンドに届いた質問生成の要求は 1 件になる",
        },
      ],
    },
    async () => {
      const generation = createDeferred();
      const { user, receivedQuestions } = renderAppWithRecordedRequests(generation.promise);

      await completeBoardOverview(user, "配合を決める");
      await clickNext(user);
      await waitFor(() => expect(receivedQuestions).toHaveLength(1));
      await clickNext(user);
      generation.resolve();

      expect(await screen.findByText(QUESTION)).toBeTruthy();
      expect(receivedQuestions).toHaveLength(1);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: "診断に時間がかかるとき",
          When: [
            "ホーム画面で「診断を始める」を押す",
            "事業概要の「小分類」で「テストボード製造 — 製造業」を選ぶ",
            "事業概要で「出荷を手配する」を選ぶ",
            "事業概要の「1つ目（必須）」に「均一な品質」を入力する",
            "事業概要で「次へ →」を押す",
            "事業部門で「ない」を選ぶ",
            "事業部門で「次へ →」を押す",
            "間接部門で「次へ →」を押す",
            "コストで「診断する」を押す",
            "診断中に、コストで「診断する」を押す",
            "コストで診断が終わるまで待つ",
          ],
          Then: "診断結果画面が表示され、バックエンドに届いた診断の送信の要求は 1 件になる",
        },
      ],
    },
    async () => {
      const diagnosisResponse = createDeferred();
      const { user, receivedDiagnoses } = renderAppWithRecordedRequests(diagnosisResponse.promise);

      await completeBoardOverview(user, "出荷を手配する");
      await clickNext(user);
      await user.click(await screen.findByRole("radio", { name: "ない" }));
      await clickNext(user);
      await screen.findByRole("checkbox", { name: "請求書発行" });
      await clickNext(user);
      await user.click(screen.getByRole("button", { name: "診断する" }));
      await waitFor(() => expect(receivedDiagnoses).toHaveLength(1));
      await user.click(screen.getByRole("button", { name: "診断する" }));
      diagnosisResponse.resolve();

      expect(await screen.findByRole("region", { name: "攻めの投資、守りの投資" })).toBeTruthy();
      expect(receivedDiagnoses).toHaveLength(1);
    },
  );

  defineCase(
    {
      steps: [
        {
          When: [
            "ホーム画面で「診断を始める」を押す",
            "事業概要の「小分類」で「テストボード製造 — 製造業」を選ぶ",
            "事業概要で「配合を決める」を選ぶ",
            "事業概要の「1つ目（必須）」に「均一な品質」を入力する",
            "事業概要で「次へ →」を押す",
            "事業部門で「← 戻る」を押す",
            "事業概要で「次へ →」を押す",
          ],
          Then: "事業部門に質問「配合を決めるのプロセスで、均一な品質のために何を工夫していますか」が表示され、バックエンドに届いた質問生成の要求は 1 件になる",
        },
      ],
    },
    async () => {
      const { user, receivedQuestions } = renderAppWithRecordedRequests();

      await completeBoardOverview(user, "配合を決める");
      await clickNext(user);
      await screen.findByText(QUESTION);
      await user.click(screen.getByRole("button", { name: "← 戻る" }));
      await clickNext(user);

      expect(await screen.findByText(QUESTION)).toBeTruthy();
      expect(receivedQuestions).toHaveLength(1);
    },
  );
});
