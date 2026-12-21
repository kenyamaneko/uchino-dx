import { screen, waitFor } from "@testing-library/react";
import { describe, expect, vi } from "vitest";
import { enterStrength, startDiagnosis } from "../test/inputOperations";
import { renderApp } from "../test/renderApp";
import { defineCase } from "../test/testCase";

describe("[リカバリーテスト]ブラウザへの診断内容の保存失敗", () => {
  defineCase(
    {
      steps: [
        {
          Given: "ブラウザが診断内容の保存を受け付けないとき",
          When: ["ホーム画面で「診断を始める」を押す", "事業概要の「1つ目（必須）」に「国産小麦の味」を入力する"],
          Then: "事業概要に「このブラウザでは診断の内容を保存できません。再読み込みすると入力が消えます。」が表示される",
        },
        {
          When: ["保存を受け付けるようにする", "事業概要の「2つ目」に「焼きたての提供」を入力する"],
          Then: "事業概要の「このブラウザでは診断の内容を保存できません。」の表示が消える",
        },
        {
          When: ["事業概要を再読み込みする"],
          Then: "事業概要の「1つ目（必須）」は「国産小麦の味」、「2つ目」は「焼きたての提供」になる",
        },
      ],
    },
    async () => {
      const storageWriteSpy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new DOMException("容量を超えた", "QuotaExceededError");
      });
      const { user, unmount } = renderApp();

      await startDiagnosis(user);
      await enterStrength(user, "1つ目（必須）", "国産小麦の味");

      expect(await screen.findByText(/診断の内容を保存できません/)).toBeTruthy();

      storageWriteSpy.mockRestore();
      await enterStrength(user, "2つ目", "焼きたての提供");

      await waitFor(() => expect(screen.queryByText(/このブラウザでは診断の内容を保存できません。/)).toBeNull());

      unmount();
      renderApp();

      expect(await screen.findByRole("textbox", { name: "1つ目（必須）" })).toHaveProperty("value", "国産小麦の味");
      expect(screen.getByRole("textbox", { name: "2つ目" })).toHaveProperty("value", "焼きたての提供");
    },
  );
});
