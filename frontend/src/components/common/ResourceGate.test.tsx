import { screen } from "@testing-library/react";
import { API_ERROR_STATUS, API_PATHS } from "@uchino-dx/api-contract";
import { HttpResponse, http } from "msw";
import { describe, expect } from "vitest";
import { checkOption, clickNext, enterStrength, selectBusiness, startDiagnosis } from "../../test/inputOperations";
import {
  BOARD_DIAGNOSIS_INPUT_PATH,
  createBoardDiagnosisInputHandler,
  createBusinessChoicesHandler,
  createIndirectTasksHandler,
  SHIPPING_PROCESS_ID,
  shippingWithoutIssueResponse,
} from "../../test/masterAResponses";
import { createErrorResponse, server } from "../../test/mockServer";
import { renderApp } from "../../test/renderApp";
import { defineCase } from "../../test/testCase";

function respondWithLoadFailure(path: string): void {
  server.use(
    http.get(path, () =>
      createErrorResponse(
        "internal_error",
        "診断に必要な情報を取得できませんでした。時間をおいて再度お試しください",
        API_ERROR_STATUS.internal_error,
      ),
    ),
  );
}

describe("[リカバリーテスト]診断マスターの読み込み失敗", () => {
  defineCase(
    {
      steps: [
        {
          Given: "ビジネスの選択肢と間接業務の一覧を取得できないとき",
          When: ["ホーム画面で「診断を始める」を押す"],
          Then: "事業概要に「業種の選択肢を読み込めませんでした。」と「業種の選択肢を読み込み直す」ボタンが表示される",
        },
        {
          When: ["ビジネスの選択肢を取得できるようにする", "事業概要で「業種の選択肢を読み込み直す」を押す"],
          Then: "事業概要に「大分類」の選択欄が表示され、「業種の選択肢を読み込めませんでした。」は表示されない",
        },
        {
          When: [
            "テストボード製造の事業部門の業務の候補を取得できなくする",
            "事業概要の「1つ目（必須）」に「均一な品質」を入力する",
            "事業概要の「小分類」で「テストボード製造 — 製造業」を選ぶ",
          ],
          Then: "事業概要に「事業部門の業務の候補を読み込めませんでした。」と「事業部門の業務の候補を読み込み直す」ボタンが表示される",
        },
        {
          When: [
            "事業部門の業務の候補を取得できるようにする",
            "事業概要で「事業部門の業務の候補を読み込み直す」を押す",
          ],
          Then: "事業概要に業務「配合を決める」が表示され、「1つ目（必須）」は「均一な品質」のままで、「事業部門の業務の候補を読み込めませんでした。」は表示されない",
        },
        {
          When: [
            "事業概要で「出荷を手配する」を選ぶ",
            "事業概要で「次へ →」を押す",
            "事業部門で「ない」を選ぶ",
            "事業部門で「次へ →」を押す",
          ],
          Then: "間接部門に「間接業務の一覧を読み込めませんでした。」と「間接業務の一覧を読み込み直す」ボタンが表示される",
        },
        {
          When: ["間接業務の一覧を取得できるようにする", "間接部門で「間接業務の一覧を読み込み直す」を押す"],
          Then: "間接部門に「請求書発行」と「勤怠管理」のチェックボックスが表示され、「間接業務の一覧を読み込めませんでした。」は表示されない",
        },
        {
          When: ["間接部門で「次へ →」を押す", "コストで「診断する」を押す"],
          Then: "診断結果画面が表示され、バックエンドに届いた診断の送信の内容は、強み「均一な品質」と、困りごとがない「出荷を手配する」の回答を持つ",
        },
      ],
    },
    async () => {
      const receivedDiagnoses: unknown[] = [];
      server.use(
        http.post(API_PATHS.diagnoses, async ({ request }) => {
          receivedDiagnoses.push(await request.json());
          return HttpResponse.json(shippingWithoutIssueResponse);
        }),
      );
      respondWithLoadFailure(API_PATHS.businessChoices);
      respondWithLoadFailure(API_PATHS.indirectTasks);
      const { user } = renderApp();

      await startDiagnosis(user);

      expect(await screen.findByText(/業種の選択肢を読み込めませんでした。/)).toBeTruthy();
      expect(screen.getByRole("button", { name: "業種の選択肢を読み込み直す" })).toBeTruthy();

      server.use(createBusinessChoicesHandler());
      await user.click(screen.getByRole("button", { name: "業種の選択肢を読み込み直す" }));

      expect(await screen.findByRole("combobox", { name: "大分類" })).toBeTruthy();
      expect(screen.queryByText(/業種の選択肢を読み込めませんでした。/)).toBeNull();

      respondWithLoadFailure(BOARD_DIAGNOSIS_INPUT_PATH);
      await enterStrength(user, "1つ目（必須）", "均一な品質");
      await selectBusiness(user, "テストボード製造 — 製造業");

      expect(await screen.findByText(/事業部門の業務の候補を読み込めませんでした。/)).toBeTruthy();
      expect(screen.getByRole("button", { name: "事業部門の業務の候補を読み込み直す" })).toBeTruthy();

      server.use(createBoardDiagnosisInputHandler());
      await user.click(screen.getByRole("button", { name: "事業部門の業務の候補を読み込み直す" }));

      expect(await screen.findByRole("checkbox", { name: "配合を決める" })).toBeTruthy();
      expect(screen.getByRole("textbox", { name: "1つ目（必須）" })).toHaveProperty("value", "均一な品質");
      expect(screen.queryByText(/事業部門の業務の候補を読み込めませんでした。/)).toBeNull();

      await checkOption(user, "出荷を手配する");
      await clickNext(user);
      await user.click(await screen.findByRole("radio", { name: "ない" }));
      await clickNext(user);

      expect(await screen.findByText(/間接業務の一覧を読み込めませんでした。/)).toBeTruthy();
      expect(screen.getByRole("heading", { name: "間接部門" })).toBeTruthy();
      expect(screen.getByRole("button", { name: "間接業務の一覧を読み込み直す" })).toBeTruthy();

      server.use(createIndirectTasksHandler());
      await user.click(screen.getByRole("button", { name: "間接業務の一覧を読み込み直す" }));

      expect(await screen.findByRole("checkbox", { name: "請求書発行" })).toBeTruthy();
      expect(screen.getByRole("checkbox", { name: "勤怠管理" })).toBeTruthy();
      expect(screen.queryByText(/間接業務の一覧を読み込めませんでした。/)).toBeNull();

      await clickNext(user);
      await user.click(screen.getByRole("button", { name: "診断する" }));

      expect(await screen.findByRole("region", { name: "攻めの投資、守りの投資" })).toBeTruthy();
      expect(receivedDiagnoses).toMatchObject([
        {
          strengths: ["均一な品質"],
          laborSavingProcesses: [{ processId: SHIPPING_PROCESS_ID, issue: { hasIssue: false } }],
        },
      ]);
    },
  );
});
