import { screen } from "@testing-library/react";
import { describe, expect } from "vitest";
import { defineCase } from "../../test/defineCase";
import { OPEN_HOME } from "../../test/diagnosisOperations";
import { renderApp } from "../../test/renderApp";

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
