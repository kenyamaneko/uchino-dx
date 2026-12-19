import { describe, expect } from "vitest";
import { defineCase } from "../test/defineCase";
import { ApiRequestError, describeFailure, describeProgressFailure } from "./apiError";

describe("[本体:診断の利用上限]上限に達したときの案内", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      steps: [
        {
          When: ["エラー『global_daily_limit_reached』を指定して、失敗の案内を作る"],
          Then: "案内は『本日の診断の受付は上限に達しました。明日以降にお試しください』になる",
        },
      ],
    },
    () => {
      const error = new ApiRequestError(
        "global_daily_limit_reached",
        "本日の診断の受付は上限に達しました。明日以降にお試しください",
      );
      expect(describeFailure(error)).toBe("本日の診断の受付は上限に達しました。明日以降にお試しください");
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      steps: [
        {
          When: ["エラー『client_daily_limit_reached』を指定して、失敗の案内を作る"],
          Then: "案内は『この環境からの本日の利用回数が上限に達しました。明日以降にお試しください』になる",
        },
      ],
    },
    () => {
      const error = new ApiRequestError(
        "client_daily_limit_reached",
        "この環境からの本日の利用回数が上限に達しました。明日以降にお試しください",
      );
      expect(describeFailure(error)).toBe("この環境からの本日の利用回数が上限に達しました。明日以降にお試しください");
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      steps: [
        {
          When: ["エラー『global_daily_limit_reached』を指定して、処理が進まなかった失敗の案内を作る"],
          Then: "案内は『本日の診断の受付は上限に達しました。明日以降にお試しください』になる",
        },
      ],
    },
    () => {
      const error = new ApiRequestError(
        "global_daily_limit_reached",
        "本日の診断の受付は上限に達しました。明日以降にお試しください",
      );
      expect(describeProgressFailure(error)).toBe("本日の診断の受付は上限に達しました。明日以降にお試しください");
    },
  );
});

describe("[共通:機能共通]失敗の案内", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      steps: [
        {
          When: ["エラー『business_not_found』を指定して、失敗の案内を作る"],
          Then: "案内は『指定したビジネスが見つかりません』になる",
        },
      ],
    },
    () => {
      const error = new ApiRequestError("business_not_found", "指定したビジネスが見つかりません");
      expect(describeFailure(error)).toBe("指定したビジネスが見つかりません");
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          When: ["エラー『network_failed』を指定して、処理が進まなかった失敗の案内を作る"],
          Then: "案内は『通信に失敗しました。接続を確認してから、もう一度お試しください。入力内容は保持しています』になる",
        },
      ],
    },
    () => {
      const error = new ApiRequestError(
        "network_failed",
        "通信に失敗しました。接続を確認してから、もう一度お試しください",
      );
      expect(describeProgressFailure(error)).toBe(
        "通信に失敗しました。接続を確認してから、もう一度お試しください。入力内容は保持しています",
      );
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          When: ["エラー『ai_unavailable』を指定して、処理が進まなかった失敗の案内を作る"],
          Then: "案内は『AIによる処理に失敗しました。入力内容は残っています。時間をおいて、もう一度お試しください』になる",
        },
      ],
    },
    () => {
      const message = "AIによる処理に失敗しました。入力内容は残っています。時間をおいて、もう一度お試しください";
      expect(describeProgressFailure(new ApiRequestError("ai_unavailable", message))).toBe(message);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["エッジケース"],
      steps: [
        {
          When: ["想定外のエラー『内部の失敗』を指定して、失敗の案内を作る"],
          Then: "案内は『予期しないエラーが起きました。時間をおいて、もう一度お試しください』になる",
        },
      ],
    },
    () => {
      expect(describeFailure(new Error("内部の失敗"))).toBe(
        "予期しないエラーが起きました。時間をおいて、もう一度お試しください",
      );
    },
  );
});
