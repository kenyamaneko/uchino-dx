import { screen } from "@testing-library/react";
import { describe, expect, vi } from "vitest";
import { SESSION_STORAGE_KEY } from "../../constants/storage";
import { globalDailyLimitReachedFixture } from "../../test/dailyLimitFixtures";
import {
  failDailyLimitStatus,
  holdDailyLimitStatus,
  respondToDailyLimitStatusWith,
} from "../../test/dailyLimitHandlers";
import { defineCase } from "../../test/defineCase";
import { OPEN_HOME, START } from "../../test/diagnosisOperations";
import { dailyLimitStatusFixture } from "../../test/fixtures";
import {
  openPrivacyPolicy,
  returnToHomeFromPrivacyPolicy,
  waitForDailyLimitStatusCheck,
} from "../../test/homeOperations";
import { startDiagnosis } from "../../test/inputOperations";
import { BACK_TO_HOME, OPEN_PRIVACY_POLICY, WAIT_FOR_DAILY_LIMIT_STATUS } from "../../test/privacyPolicyOperations";
import { renderApp } from "../../test/renderApp";

const CHECKING_PATTERN = /確認しています/;
const UNCONFIRMED_PATTERN = /確認できませんでした/;
const LIMIT_REACHED_PATTERN = /診断の受付は上限に達しました/;
const DISCARDED_PATTERN = /破棄しました/;
const BROKEN_CONTENT = "{壊れた内容";
const RELOAD_OPERATION = "ブラウザを再読み込みする";
const GIVEN_CHECK_IS_SLOW = "診断の受付状況の確認に、時間がかかっているとき";
const GIVEN_NOT_REACHED = "その日の AI を呼ぶ操作の回数が、全体の利用上限にも接続元ごとの利用上限にも達していないとき";
const GIVEN_GLOBAL_LIMIT_ONLY = "その日の AI を呼ぶ操作の回数が、全体の利用上限にだけ達しているとき";
const GIVEN_STATUS_UNAVAILABLE = "診断の受付状況を確認できないとき";
const GIVEN_BROKEN_CONTENT_AND_GLOBAL_LIMIT_ONLY =
  "保持していた内容が壊れていて、その日の AI を呼ぶ操作の回数が、全体の利用上限にだけ達しているとき";
const RETURN_TO_HOME_OPERATIONS = [OPEN_PRIVACY_POLICY, BACK_TO_HOME, WAIT_FOR_DAILY_LIMIT_STATUS] as const;

function findStartButton(): HTMLButtonElement {
  return screen.getByRole("button", { name: "診断を始める" }) as HTMLButtonElement;
}

describe("[本体:画面遷移]受付状況を確認できないときの診断の開始", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: GIVEN_STATUS_UNAVAILABLE,
          When: [OPEN_HOME, WAIT_FOR_DAILY_LIMIT_STATUS, START],
          Then: "診断の入力画面の事業概要が表示される",
        },
      ],
    },
    async () => {
      failDailyLimitStatus();
      const { user } = renderApp();
      await waitForDailyLimitStatusCheck();
      await startDiagnosis(user);
      expect(await screen.findByRole("heading", { name: "診断の入力" })).toBeTruthy();
      expect(screen.getByRole("heading", { name: "事業概要" })).toBeTruthy();
    },
  );
});

describe("[本体:診断の利用上限]診断の受付状況の表示", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: GIVEN_CHECK_IS_SLOW,
          When: [OPEN_HOME],
          Then: "ホーム画面に『確認しています』と表示される",
        },
      ],
    },
    async () => {
      const check = holdDailyLimitStatus();
      renderApp();
      expect(await screen.findByText(CHECKING_PATTERN)).toBeTruthy();
      check.release();
      await waitForDailyLimitStatusCheck();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: GIVEN_CHECK_IS_SLOW,
          When: [OPEN_HOME],
          Then: "ホーム画面の『診断を始める』は押せない状態になる",
        },
      ],
    },
    async () => {
      const check = holdDailyLimitStatus();
      renderApp();
      await screen.findByText(CHECKING_PATTERN);
      expect(findStartButton().disabled).toBe(true);
      check.release();
      await waitForDailyLimitStatusCheck();
    },
  );

  const startableCases = [
    {
      given: GIVEN_NOT_REACHED,
      outcome: "正常系",
      viewpoints: undefined,
      prepareStatus: () => respondToDailyLimitStatusWith(dailyLimitStatusFixture),
    },
    {
      given: GIVEN_STATUS_UNAVAILABLE,
      outcome: "異常系",
      viewpoints: ["外部依存の失敗"] as const,
      prepareStatus: failDailyLimitStatus,
    },
  ] as const;

  for (const row of startableCases) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: row.outcome,
        観点: row.viewpoints,
        steps: [
          {
            Given: row.given,
            When: [OPEN_HOME, WAIT_FOR_DAILY_LIMIT_STATUS],
            Then: "ホーム画面の『診断を始める』は押せる状態になる",
          },
        ],
      },
      async () => {
        row.prepareStatus();
        renderApp();
        await waitForDailyLimitStatusCheck();
        expect(findStartButton().disabled).toBe(false);
      },
    );
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: GIVEN_NOT_REACHED,
          When: [OPEN_HOME, WAIT_FOR_DAILY_LIMIT_STATUS],
          Then: "ホーム画面に『確認しています』と表示されない",
        },
      ],
    },
    async () => {
      respondToDailyLimitStatusWith(dailyLimitStatusFixture);
      renderApp();
      await waitForDailyLimitStatusCheck();
      expect(screen.queryByText(CHECKING_PATTERN)).toBeNull();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["回復確認"],
      steps: [
        {
          Given: GIVEN_GLOBAL_LIMIT_ONLY,
          When: [OPEN_HOME, WAIT_FOR_DAILY_LIMIT_STATUS],
          Then: "ホーム画面の『診断を始める』は押せない状態になる",
        },
        {
          Given: GIVEN_NOT_REACHED,
          When: RETURN_TO_HOME_OPERATIONS,
          Then: "ホーム画面の『診断を始める』は押せる状態になる",
        },
      ],
    },
    async () => {
      respondToDailyLimitStatusWith(globalDailyLimitReachedFixture);
      const { user } = renderApp();
      await waitForDailyLimitStatusCheck();
      expect(findStartButton().disabled).toBe(true);

      respondToDailyLimitStatusWith(dailyLimitStatusFixture);
      await openPrivacyPolicy(user);
      await returnToHomeFromPrivacyPolicy(user);
      await waitForDailyLimitStatusCheck();
      expect(findStartButton().disabled).toBe(false);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["回復確認"],
      steps: [
        {
          Given: GIVEN_GLOBAL_LIMIT_ONLY,
          When: [OPEN_HOME, WAIT_FOR_DAILY_LIMIT_STATUS],
          Then: "ホーム画面に『診断の受付は上限に達しました』と表示される",
        },
        {
          Given: GIVEN_NOT_REACHED,
          When: RETURN_TO_HOME_OPERATIONS,
          Then: "ホーム画面に『診断の受付は上限に達しました』と表示されない",
        },
      ],
    },
    async () => {
      respondToDailyLimitStatusWith(globalDailyLimitReachedFixture);
      const { user } = renderApp();
      await waitForDailyLimitStatusCheck();
      expect(screen.getByText(LIMIT_REACHED_PATTERN)).toBeTruthy();

      respondToDailyLimitStatusWith(dailyLimitStatusFixture);
      await openPrivacyPolicy(user);
      await returnToHomeFromPrivacyPolicy(user);
      await waitForDailyLimitStatusCheck();
      expect(screen.queryByText(LIMIT_REACHED_PATTERN)).toBeNull();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗", "回復確認"],
      steps: [
        {
          Given: GIVEN_STATUS_UNAVAILABLE,
          When: [OPEN_HOME, WAIT_FOR_DAILY_LIMIT_STATUS],
          Then: "ホーム画面に『確認できませんでした』と表示される",
        },
        {
          Given: GIVEN_NOT_REACHED,
          When: RETURN_TO_HOME_OPERATIONS,
          Then: "ホーム画面に『確認できませんでした』と表示されない",
        },
      ],
    },
    async () => {
      failDailyLimitStatus();
      const { user } = renderApp();
      await waitForDailyLimitStatusCheck();
      expect(screen.getByText(UNCONFIRMED_PATTERN)).toBeTruthy();

      respondToDailyLimitStatusWith(dailyLimitStatusFixture);
      await openPrivacyPolicy(user);
      await returnToHomeFromPrivacyPolicy(user);
      await waitForDailyLimitStatusCheck();
      expect(screen.queryByText(UNCONFIRMED_PATTERN)).toBeNull();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["エッジケース"],
      steps: [
        {
          Given: GIVEN_BROKEN_CONTENT_AND_GLOBAL_LIMIT_ONLY,
          When: [RELOAD_OPERATION, WAIT_FOR_DAILY_LIMIT_STATUS],
          Then: "ホーム画面に『破棄しました』と表示される",
        },
      ],
    },
    async () => {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, BROKEN_CONTENT);
      respondToDailyLimitStatusWith(globalDailyLimitReachedFixture);
      renderApp();
      await waitForDailyLimitStatusCheck();
      expect(screen.getByText(DISCARDED_PATTERN)).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["エッジケース"],
      steps: [
        {
          Given: GIVEN_BROKEN_CONTENT_AND_GLOBAL_LIMIT_ONLY,
          When: [RELOAD_OPERATION, WAIT_FOR_DAILY_LIMIT_STATUS],
          Then: "ホーム画面に『診断の受付は上限に達しました』と表示される",
        },
      ],
    },
    async () => {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, BROKEN_CONTENT);
      respondToDailyLimitStatusWith(globalDailyLimitReachedFixture);
      renderApp();
      await waitForDailyLimitStatusCheck();
      expect(screen.getByText(LIMIT_REACHED_PATTERN)).toBeTruthy();
    },
  );
});

describe("[共通:プライバシーポリシー:画面表示]ホーム画面の保存の案内", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [{ When: [OPEN_HOME], Then: "ホーム画面に『タブを閉じると消えます』と表示される" }],
    },
    () => {
      renderApp();
      expect(screen.getByText("タブを閉じると消えます", { exact: false })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [{ When: [OPEN_HOME], Then: "ホーム画面に『このアプリのサーバーには保存しません』と表示される" }],
    },
    () => {
      renderApp();
      expect(screen.getByText("このアプリのサーバーには保存しません", { exact: false })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [{ When: [OPEN_HOME], Then: "ホーム画面に『一時的に残ります』と表示される" }],
    },
    () => {
      renderApp();
      expect(screen.getByText("一時的に残ります", { exact: false })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        { When: [OPEN_HOME], Then: "ホーム画面に、『詳しくは、』を含む、プライバシーポリシーの案内が表示される" },
      ],
    },
    () => {
      renderApp();
      expect(screen.getByText("詳しくは、", { exact: false })).toBeTruthy();
    },
  );
});
