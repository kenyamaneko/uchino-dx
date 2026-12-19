import { afterEach, describe, expect, vi } from "vitest";
import {
  createEmptyTaskAnswer,
  createInitialDraft,
  setStrength,
  setStrengthAnswer,
  updateProcessAnswer,
} from "../domain/draft";
import { defineCase, type Viewpoint } from "../test/defineCase";
import { createFakeStorage } from "../test/fakeStorage";
import { diagnoseResponseFixture } from "../test/fixtures";
import { createSessionStorageStore } from "./sessionStorageStore";

const STORAGE_KEY = "uchino-dx-diagnosis-session";
const CURRENT_STORAGE_VERSION = 4;
const PREVIOUS_STORAGE_VERSION = 3;

function buildSession() {
  const draft = updateProcessAnswer(
    setStrengthAnswer(setStrength(createInitialDraft(), 0, "短納期"), "process-a", "短納期", {
      mode: "text",
      text: "工夫",
    }),
    "process-a",
    () => ({ ...createEmptyTaskAnswer(), issue: { status: "yes", detail: "手作業" } }),
  );
  return {
    draft,
    diagnosis: {
      response: diagnoseResponseFixture,
      links: [{ fromProcessId: "process-a", toProcessId: "process-b" }],
      context: {
        businessName: "金属加工",
        processes: [{ id: "process-a", name: "加工方法を決定する", diagnosisType: "value_creation" as const }],
        indirectTasks: [{ id: "task-a", name: "請求・入金確認" }],
      },
    },
  };
}

function buildInvalidKindContent(): string {
  return JSON.stringify({ version: CURRENT_STORAGE_VERSION, ...buildSession() })
    .replaceAll("offenseInvestment", "offense")
    .replaceAll("defenseInvestment", "defense");
}

describe("[本体:診断の保持:保存と取得]入力と診断結果の保存", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ブラウザが保存を受け付けるとき",
          When: ["強み『短納期』の入力と、ビジネス『金属加工』の診断結果を保存する"],
          Then: "保存は成功する",
        },
      ],
    },
    () => {
      const storage = createFakeStorage();
      const store = createSessionStorageStore(() => storage);
      expect(() => store.save(buildSession())).not.toThrow();
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        {
          Given: "ブラウザが保存を受け付けないとき",
          When: ["強み『短納期』の入力と、ビジネス『金属加工』の診断結果を保存する"],
          Then: "保存は、ブラウザの保存容量を超えたことを示すエラーになる",
        },
      ],
    },
    () => {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      const storage = createFakeStorage({ isWritable: false });
      const store = createSessionStorageStore(() => storage);
      expect(() => store.save(buildSession())).toThrow(
        expect.objectContaining({ name: "QuotaExceededError", message: "容量を超えた" }),
      );
    },
  );
});

describe("[本体:診断の保持:保存と取得]保存した入力と診断結果の読み込み", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: ["強み『短納期』の入力と、ビジネス『金属加工』の診断結果を保存する", "保存した内容を読み込む"],
          Then: "強み『短納期』、固有プロセス『加工方法を決定する』の強み『短納期』への回答『工夫』、固有プロセス『加工方法を決定する』の困りごと『ある』と詳細『手作業』が復元される",
        },
      ],
    },
    () => {
      const storage = createFakeStorage();
      const store = createSessionStorageStore(() => storage);
      const session = buildSession();
      store.save(session);
      expect(store.load()).toEqual({
        status: "restored",
        session: expect.objectContaining({ draft: session.draft }),
      });
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: ["強み『短納期』の入力と、ビジネス『金属加工』の診断結果を保存する", "保存した内容を読み込む"],
          Then: "ビジネス名『金属加工』、固有プロセス『加工方法を決定する』、間接業務『請求・入金確認』、攻めの投資の提案『短納期で対応できる強みを伸ばすこと』、守りの投資の提案『入金確認にかかる手間を減らすこと』、プロセスのつながり1本が復元される",
        },
      ],
    },
    () => {
      const storage = createFakeStorage();
      const store = createSessionStorageStore(() => storage);
      const session = buildSession();
      store.save(session);
      expect(store.load()).toEqual({
        status: "restored",
        session: expect.objectContaining({ diagnosis: session.diagnosis }),
      });
    },
  );
});

describe("[本体:診断の保持:保存と取得]保存した内容が無いときの読み込み", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: "何も保存していないとき",
          When: ["保存した内容を読み込む"],
          Then: "保存した内容は無い",
        },
      ],
    },
    () => {
      const storage = createFakeStorage();
      expect(createSessionStorageStore(() => storage).load()).toEqual({ status: "empty" });
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [
            "強み『短納期』の入力と、ビジネス『金属加工』の診断結果を保存する",
            "保存した内容を消去する",
            "保存した内容を読み込む",
          ],
          Then: "保存した内容は無い",
        },
      ],
    },
    () => {
      const storage = createFakeStorage();
      const store = createSessionStorageStore(() => storage);
      store.save(buildSession());
      store.clear();
      expect(store.load()).toEqual({ status: "empty" });
    },
  );
});

describe("[本体:診断の保持:保存と取得]読み込めない保存内容の扱い", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  type UnreadableCase = {
    readonly given: string;
    readonly content: () => string;
    readonly viewpoints: readonly Viewpoint[];
  };

  const invalidJsonCase: UnreadableCase = {
    given: "ブラウザに保存した診断の入力と結果が、JSONとして読めないとき",
    content: () => "{壊れた内容",
    viewpoints: ["エッジケース"],
  };
  const missingFieldsCase: UnreadableCase = {
    given: "保存した入力に、ビジネスや強みの項目が無いとき",
    content: () => JSON.stringify({ version: CURRENT_STORAGE_VERSION, draft: { step: 0 }, diagnosis: null }),
    viewpoints: ["エッジケース"],
  };
  const versionThreeCase: UnreadableCase = {
    given: "ブラウザに、保存の形式のバージョンが 3 の診断の入力と結果が残っているとき",
    content: () => JSON.stringify({ version: PREVIOUS_STORAGE_VERSION, ...buildSession() }),
    viewpoints: ["境界値"],
  };
  const invalidKindCase: UnreadableCase = {
    given: "ブラウザに保存した診断結果の投資区分が『offense』『defense』のとき",
    content: buildInvalidKindContent,
    viewpoints: ["エッジケース"],
  };

  for (const row of [invalidJsonCase, missingFieldsCase, versionThreeCase, invalidKindCase]) {
    defineCase(
      {
        種別: "単体テスト",
        正常異常: "異常系",
        観点: row.viewpoints,
        steps: [
          {
            Given: row.given,
            When: ["ブラウザに保存した診断の入力と結果を読み込む"],
            Then: "保存した診断の入力と結果は、読み込めない",
          },
        ],
      },
      () => {
        vi.spyOn(console, "warn").mockImplementation(() => undefined);
        const storage = createFakeStorage();
        storage.setItem(STORAGE_KEY, row.content());
        expect(createSessionStorageStore(() => storage).load()).toEqual({ status: "unreadable" });
      },
    );
  }

  for (const row of [invalidJsonCase, versionThreeCase, invalidKindCase]) {
    defineCase(
      {
        種別: "単体テスト",
        正常異常: "異常系",
        観点: row.viewpoints,
        steps: [
          {
            Given: row.given,
            When: ["ブラウザに保存した診断の入力と結果を読み込む"],
            Then: "保存した診断の入力と結果は、ブラウザから消える",
          },
        ],
      },
      () => {
        vi.spyOn(console, "warn").mockImplementation(() => undefined);
        const storage = createFakeStorage();
        storage.setItem(STORAGE_KEY, row.content());
        createSessionStorageStore(() => storage).load();
        expect(storage.getItem(STORAGE_KEY)).toBeNull();
      },
    );
  }
});
