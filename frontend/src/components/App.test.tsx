import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, vi } from "vitest";
import { SESSION_STORAGE_KEY } from "../constants/storage";
import { defineCase } from "../test/defineCase";
import { METAL_BUSINESS_ID } from "../test/fixtures";
import {
  clickNext,
  completeMetalDiagnosis,
  completeMetalOverview,
  enterStrength,
  selectBusiness,
  startDiagnosis,
} from "../test/inputOperations";
import { receivedBodies } from "../test/mockServer";
import { renderApp } from "../test/renderApp";

const START_OPERATION = "ホーム画面で、『診断を始める』を押す";
const METAL_OVERVIEW_OPERATIONS = [
  "事業概要で、ビジネス『金属加工 — 製造業』を選ぶ",
  "事業概要で、強みの1つ目に『短納期』を入力する",
  "事業概要で、事業部門の業務『加工方法を決定する』『工数を見積もり、納期を回答する』『設備・作業を割り当てる』『加工・検査実績を記録する』を選ぶ",
  "事業概要で、『次へ →』を押す",
] as const;
const METAL_DIVISION_OPERATIONS = [
  "事業部門で、価値創出の業務『加工方法を決定する』『工数を見積もり、納期を回答する』『設備・作業を割り当てる』の回答の選択に『わからない・特になし』を選ぶ",
  "事業部門で、省力化の業務『加工・検査実績を記録する』の困りごとに『ない』を選ぶ",
  "事業部門で、『次へ →』を押す",
] as const;
const SUBMIT_OPERATION = "間接部門で、『診断する』を押す";
const RELOAD_OPERATION = "ブラウザを再読み込みする";
const BROKEN_CONTENT_NOTICE = "保存していた診断の内容を読み込めなかったため、破棄しました。";
const BROKEN_CONTENT_NOTICE_PATTERN = /破棄しました/;
const STORAGE_REJECTED_NOTICE = "このブラウザでは診断の内容を保存できません。再読み込みすると入力が消えます。";
const THEN_DIAGNOSIS_SENT_ONCE =
  "診断の送信に送られたものは、ビジネス『金属加工』、強み『短納期』、価値創出の業務『加工方法を決定する』『工数を見積もり、納期を回答する』『設備・作業を割り当てる』、省力化の業務『加工・検査実績を記録する』の1件だけになる";
const STORAGE_REJECTED_NOTICE_PATTERN = /保存できません/;

describe("[本体:画面構成:要素の配置]ホーム画面の要素", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: ["ホーム画面を開く"],
          Then: "ホーム画面に『診断を始める』ボタンが表示される",
        },
      ],
    },
    () => {
      renderApp();
      expect(screen.getByRole("button", { name: "診断を始める" })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: ["ホーム画面を開く"],
          Then: "ホーム画面に、アプリの題名『で、結局うちのDXは何をすればいいんですか？』が最上位の見出しとして表示される",
        },
      ],
    },
    () => {
      renderApp();
      expect(screen.getByRole("heading", { level: 1, name: /結局うちのDXは/ })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: ["ホーム画面を開く"],
          Then: "ホーム画面に『プライバシーポリシー』ボタンが表示される",
        },
      ],
    },
    () => {
      renderApp();
      expect(screen.getByRole("button", { name: "プライバシーポリシー" })).toBeTruthy();
    },
  );
});

describe("[本体:画面遷移]ホーム、入力、診断結果", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [START_OPERATION],
          Then: "診断の入力画面の事業概要が表示される",
        },
      ],
    },
    async () => {
      const { user } = renderApp();
      await startDiagnosis(user);
      expect(screen.getByRole("heading", { name: "診断の入力" })).toBeTruthy();
      expect(screen.getByRole("heading", { name: "事業概要" })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [START_OPERATION, ...METAL_OVERVIEW_OPERATIONS, ...METAL_DIVISION_OPERATIONS, SUBMIT_OPERATION],
          Then: "診断結果の『攻めの投資』の見出しが表示される",
        },
      ],
    },
    async () => {
      const { user } = renderApp();
      await completeMetalDiagnosis(user);
      expect(screen.getByRole("heading", { name: "攻めの投資" })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [START_OPERATION, ...METAL_OVERVIEW_OPERATIONS, ...METAL_DIVISION_OPERATIONS, SUBMIT_OPERATION],
          Then: "診断結果の『守りの投資』の見出しが表示される",
        },
      ],
    },
    async () => {
      const { user } = renderApp();
      await completeMetalDiagnosis(user);
      expect(screen.getByRole("heading", { name: "守りの投資" })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [
            START_OPERATION,
            ...METAL_OVERVIEW_OPERATIONS,
            ...METAL_DIVISION_OPERATIONS,
            SUBMIT_OPERATION,
            "診断結果で、『新しい診断を始める』を押す",
          ],
          Then: "ホーム画面が表示される",
        },
      ],
    },
    async () => {
      const { user } = renderApp();
      await completeMetalDiagnosis(user);
      await user.click(screen.getByRole("button", { name: "新しい診断を始める" }));
      expect(screen.getByRole("button", { name: "診断を始める" })).toBeTruthy();
    },
  );
});

describe("[本体:診断の保持:復元]再読み込み", () => {
  const reloadAtOverview = [
    START_OPERATION,
    "事業概要で、ビジネス『金属加工 — 製造業』を選ぶ",
    "事業概要で、強みの1つ目に『短納期』を入力する",
    RELOAD_OPERATION,
  ] as const;

  async function reloadAfterOverviewInput() {
    const first = renderApp();
    await startDiagnosis(first.user);
    await selectBusiness(first.user, "金属加工 — 製造業");
    await enterStrength(first.user, "1つ目（必須）", "短納期");
    first.unmount();
    renderApp();
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: reloadAtOverview,
          Then: "診断の入力画面の事業概要が表示される",
        },
      ],
    },
    async () => {
      await reloadAfterOverviewInput();
      expect(await screen.findByRole("heading", { name: "事業概要" })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: reloadAtOverview,
          Then: "事業概要のビジネスは『金属加工』になる",
        },
      ],
    },
    async () => {
      await reloadAfterOverviewInput();
      expect(
        ((await screen.findByRole("combobox", { name: "ビジネスの候補" })) as HTMLSelectElement).selectedOptions[0]
          ?.textContent,
      ).toBe("金属加工");
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: reloadAtOverview,
          Then: "事業概要の強みの1つ目は『短納期』になる",
        },
      ],
    },
    async () => {
      await reloadAfterOverviewInput();
      expect((await screen.findByLabelText<HTMLInputElement>("1つ目（必須）")).value).toBe("短納期");
    },
  );

  const answerOneDivisionTask = [
    START_OPERATION,
    ...METAL_OVERVIEW_OPERATIONS,
    "事業部門で、価値創出の業務『加工方法を決定する』の回答の選択に『わからない・特になし』を選ぶ",
    RELOAD_OPERATION,
  ] as const;

  async function reloadAfterAnsweringOneDivisionTask() {
    const first = renderApp();
    await startDiagnosis(first.user);
    await completeMetalOverview(first.user);
    await clickNext(first.user);
    await first.user.click(await screen.findByRole("button", { name: "加工方法を決定する、未回答" }));
    await first.user.selectOptions(await screen.findByRole("combobox", { name: "回答の選択" }), "わからない・特になし");
    first.unmount();
    renderApp();
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: answerOneDivisionTask,
          Then: "診断の入力画面の事業部門が表示される",
        },
      ],
    },
    async () => {
      await reloadAfterAnsweringOneDivisionTask();
      await screen.findByText("1 / 4 件完了");
      expect(screen.getByRole("heading", { name: "事業部門" })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: answerOneDivisionTask,
          Then: "事業部門に『1 / 4 件完了』と表示される",
        },
      ],
    },
    async () => {
      await reloadAfterAnsweringOneDivisionTask();
      expect(await screen.findByText("1 / 4 件完了")).toBeTruthy();
    },
  );

  const reloadAtResult = [
    START_OPERATION,
    ...METAL_OVERVIEW_OPERATIONS,
    ...METAL_DIVISION_OPERATIONS,
    SUBMIT_OPERATION,
    RELOAD_OPERATION,
  ] as const;

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "攻めの投資の提案の要点が『短納期で対応できる強みを伸ばすこと』のとき",
          When: reloadAtResult,
          Then: "診断結果の1ページ目に、攻めの投資の提案の要点『短納期で対応できる強みを伸ばすこと』が、かぎ括弧で囲まれて表示される",
        },
      ],
    },
    async () => {
      const first = renderApp();
      await completeMetalDiagnosis(first.user);
      first.unmount();
      renderApp();
      const page = screen.getByRole("region", { name: "攻めの投資、守りの投資" });
      expect(within(page).getByText("「短納期で対応できる強みを伸ばすこと」")).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: reloadAtResult,
          Then: THEN_DIAGNOSIS_SENT_ONCE,
        },
      ],
    },
    async () => {
      const first = renderApp();
      await completeMetalDiagnosis(first.user);
      first.unmount();
      renderApp();
      await screen.findByRole("heading", { name: "攻めの投資" });
      expect(receivedBodies.diagnoses).toEqual([
        expect.objectContaining({
          businessId: METAL_BUSINESS_ID,
          strengths: ["短納期"],
          valueCreationProcesses: [
            expect.objectContaining({ processId: "test-process-method" }),
            expect.objectContaining({ processId: "test-process-estimate" }),
            expect.objectContaining({ processId: "test-process-schedule" }),
          ],
          laborSavingProcesses: [expect.objectContaining({ processId: "test-process-record" })],
        }),
      ]);
    },
  );
});

describe("[本体:診断の保持:復元]新しい診断の開始後の再読み込み", () => {
  const startNewAndReload = [
    START_OPERATION,
    ...METAL_OVERVIEW_OPERATIONS,
    ...METAL_DIVISION_OPERATIONS,
    SUBMIT_OPERATION,
    "診断結果で、『新しい診断を始める』を押す",
    RELOAD_OPERATION,
  ] as const;

  async function reloadAfterStartingNew() {
    const first = renderApp();
    await completeMetalDiagnosis(first.user);
    await first.user.click(screen.getByRole("button", { name: "新しい診断を始める" }));
    first.unmount();
    renderApp();
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: startNewAndReload,
          Then: "ホーム画面が表示される",
        },
      ],
    },
    async () => {
      await reloadAfterStartingNew();
      expect(screen.getByRole("button", { name: "診断を始める" })).toBeTruthy();
    },
  );
});

describe("[本体:診断の保持:復元]読み込めない保持内容の破棄", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["エッジケース", "回復確認"],
      steps: [
        {
          Given: "保持していた内容が壊れているとき",
          When: [RELOAD_OPERATION],
          Then: "ホーム画面が表示される",
        },
        {
          When: [START_OPERATION],
          Then: "診断の入力画面の事業概要が表示される",
        },
      ],
    },
    async () => {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, "{壊れた内容");
      const { user } = renderApp();
      expect(screen.getByRole("button", { name: "診断を始める" })).toBeTruthy();
      await startDiagnosis(user);
      expect(await screen.findByRole("heading", { name: "事業概要" })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["エッジケース"],
      steps: [
        {
          Given: "保持していた内容が壊れているとき",
          When: [RELOAD_OPERATION],
          Then: `ホーム画面に『${BROKEN_CONTENT_NOTICE}』と表示される`,
        },
      ],
    },
    () => {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, "{壊れた内容");
      renderApp();
      expect(screen.getByText(BROKEN_CONTENT_NOTICE_PATTERN)).toBeTruthy();
    },
  );
});

describe("[本体:診断の保持:保存と取得]保存できないブラウザでの入力", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗", "回復確認"],
      steps: [
        {
          Given: "ブラウザが保存を受け付けないとき",
          When: [START_OPERATION],
          Then: `事業概要に『${STORAGE_REJECTED_NOTICE}』と表示される`,
        },
        {
          Given: "ブラウザが保存を受け付けるようになったとき",
          When: ["事業概要で、強みの1つ目に『短納期』を入力する"],
          Then: `事業概要に『${STORAGE_REJECTED_NOTICE}』と表示されない`,
        },
      ],
    },
    async () => {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      const rejectingSetItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new DOMException("容量を超えた", "QuotaExceededError");
      });
      const { user } = renderApp();
      await startDiagnosis(user);
      expect(await screen.findByText(STORAGE_REJECTED_NOTICE_PATTERN)).toBeTruthy();
      rejectingSetItem.mockRestore();
      await enterStrength(user, "1つ目（必須）", "短納期");
      await waitFor(() => expect(screen.queryByText(STORAGE_REJECTED_NOTICE_PATTERN)).toBeNull());
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: "ブラウザが保存を受け付けないとき",
          When: [START_OPERATION],
          Then: "診断の入力画面の事業概要が表示される",
        },
      ],
    },
    async () => {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new DOMException("容量を超えた", "QuotaExceededError");
      });
      const { user } = renderApp();
      await startDiagnosis(user);
      await screen.findByText(STORAGE_REJECTED_NOTICE_PATTERN);
      expect(screen.getByRole("heading", { name: "事業概要" })).toBeTruthy();
    },
  );
});
