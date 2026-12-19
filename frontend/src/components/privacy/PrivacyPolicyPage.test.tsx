import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect } from "vitest";
import { defineCase } from "../../test/defineCase";
import { openPrivacyPolicy, returnToHomeFromPrivacyPolicy } from "../../test/homeOperations";
import { startDiagnosis } from "../../test/inputOperations";
import { BACK_TO_HOME, OPEN_PRIVACY_POLICY_FROM_HOME } from "../../test/privacyPolicyOperations";
import { renderApp } from "../../test/renderApp";

const START = "ホーム画面で、『診断を始める』を押す";
const PAGE_HEADING = "プライバシーポリシー";
const INQUIRY_FORM_URL = "https://forms.gle/3Ufx2PUYRW8N4mEp9";

async function openPrivacyPolicyPage() {
  const { user } = renderApp();
  await openPrivacyPolicy(user);
  await screen.findByRole("heading", { name: PAGE_HEADING });
  return user;
}

function findSection(headingName: string): HTMLElement {
  return screen.getByRole("heading", { name: headingName }).closest("section") as HTMLElement;
}

describe("[本体:画面遷移]プライバシーポリシーを開く", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [{ When: [...OPEN_PRIVACY_POLICY_FROM_HOME], Then: "プライバシーポリシー画面が表示される" }],
    },
    async () => {
      await openPrivacyPolicyPage();
      expect(screen.getByRole("heading", { name: PAGE_HEADING })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [...OPEN_PRIVACY_POLICY_FROM_HOME],
          Then: "プライバシーポリシー画面の見出し『プライバシーポリシー』にフォーカスがある",
        },
      ],
    },
    async () => {
      await openPrivacyPolicyPage();
      const heading = screen.getByRole("heading", { name: PAGE_HEADING });
      await waitFor(() => expect(document.activeElement).toBe(heading));
    },
  );
});

describe("[本体:画面遷移]プライバシーポリシーから戻る", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [{ When: [...OPEN_PRIVACY_POLICY_FROM_HOME, BACK_TO_HOME], Then: "ホーム画面が表示される" }],
    },
    async () => {
      const user = await openPrivacyPolicyPage();
      await returnToHomeFromPrivacyPolicy(user);
      expect(await screen.findByRole("button", { name: "診断を始める" })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [...OPEN_PRIVACY_POLICY_FROM_HOME, BACK_TO_HOME, START],
          Then: "診断の入力画面の事業概要が表示される",
        },
      ],
    },
    async () => {
      const user = await openPrivacyPolicyPage();
      await returnToHomeFromPrivacyPolicy(user);
      await startDiagnosis(user);
      expect(await screen.findByRole("heading", { name: "診断の入力" })).toBeTruthy();
      expect(screen.getByRole("heading", { name: "事業概要" })).toBeTruthy();
    },
  );
});

describe("[本体:画面構成:要素の配置]プライバシーポリシー画面の要素", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [...OPEN_PRIVACY_POLICY_FROM_HOME],
          Then: "プライバシーポリシー画面に、画面全体の見出し『プライバシーポリシー』が表示される",
        },
      ],
    },
    async () => {
      await openPrivacyPolicyPage();
      expect(screen.getByRole("heading", { name: PAGE_HEADING })).toBeTruthy();
    },
  );

  for (const headingName of [
    "このブラウザに残る内容",
    "AI に送る内容",
    "AI Gateway の記録",
    "アクセスの記録",
    "利用回数の制限のために保存する内容",
    "事業者と連絡先",
  ]) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: "正常系",
        steps: [
          {
            When: [...OPEN_PRIVACY_POLICY_FROM_HOME],
            Then: `プライバシーポリシー画面に、見出し『${headingName}』が表示される`,
          },
        ],
      },
      async () => {
        await openPrivacyPolicyPage();
        expect(screen.getByRole("heading", { name: headingName })).toBeTruthy();
      },
    );
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [...OPEN_PRIVACY_POLICY_FROM_HOME],
          Then: "プライバシーポリシー画面に『ホーム画面に戻る』ボタンが表示される",
        },
      ],
    },
    async () => {
      await openPrivacyPolicyPage();
      expect(screen.getByRole("button", { name: "ホーム画面に戻る" })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [...OPEN_PRIVACY_POLICY_FROM_HOME],
          Then: "プライバシーポリシー画面に『問い合わせフォーム』リンクが表示される",
        },
      ],
    },
    async () => {
      await openPrivacyPolicyPage();
      expect(screen.getByRole("link", { name: "問い合わせフォーム" })).toBeTruthy();
    },
  );
});

describe("[共通:プライバシーポリシー:画面表示]このブラウザに残る内容の説明", () => {
  for (const phrase of ["タブを閉じると消えます", "このアプリのサーバーには保存しません"]) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: "正常系",
        steps: [
          {
            When: [...OPEN_PRIVACY_POLICY_FROM_HOME],
            Then: `プライバシーポリシー画面の見出し『このブラウザに残る内容』の説明に、『${phrase}』と表示される`,
          },
        ],
      },
      async () => {
        await openPrivacyPolicyPage();
        expect(within(findSection("このブラウザに残る内容")).getByText(phrase, { exact: false })).toBeTruthy();
      },
    );
  }
});

describe("[共通:プライバシーポリシー:画面表示]AI に送る内容の説明", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [...OPEN_PRIVACY_POLICY_FROM_HOME],
          Then: "プライバシーポリシー画面の見出し『AI に送る内容』の説明に、送り先として『Anthropic の AI (Claude)』と表示される",
        },
      ],
    },
    async () => {
      await openPrivacyPolicyPage();
      expect(within(findSection("AI に送る内容")).getByText("Anthropic の AI (Claude)", { exact: false })).toBeTruthy();
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [...OPEN_PRIVACY_POLICY_FROM_HOME],
          Then: "プライバシーポリシー画面の見出し『AI に送る内容』の説明に、中継するサービスとして『Cloudflare の AI Gateway』と表示される",
        },
      ],
    },
    async () => {
      await openPrivacyPolicyPage();
      expect(within(findSection("AI に送る内容")).getByText("Cloudflare の AI Gateway", { exact: false })).toBeTruthy();
    },
  );

  for (const item of [
    "選んだビジネス",
    "お客様が自社を選ぶ理由",
    "質問への回答",
    "選んだ業務と、業務ごとの困りごと",
    "担当人数と時間配分",
    "システム化の状況",
  ]) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: "正常系",
        steps: [
          {
            When: [...OPEN_PRIVACY_POLICY_FROM_HOME],
            Then: `プライバシーポリシー画面の見出し『AI に送る内容』の項目に、『${item}』が表示される`,
          },
        ],
      },
      async () => {
        await openPrivacyPolicyPage();
        const itemTexts = within(findSection("AI に送る内容"))
          .getAllByRole("listitem")
          .map((listItem) => listItem.textContent);
        expect(itemTexts).toContainEqual(expect.stringContaining(item));
      },
    );
  }
});

describe("[共通:プライバシーポリシー:画面表示]AI Gateway の記録の説明", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [...OPEN_PRIVACY_POLICY_FROM_HOME],
          Then: "プライバシーポリシー画面の見出し『AI Gateway の記録』の説明に、AI に送った内容と AI の応答が『一時的に残ります』と表示される",
        },
      ],
    },
    async () => {
      await openPrivacyPolicyPage();
      expect(within(findSection("AI Gateway の記録")).getByText("一時的に残ります", { exact: false })).toBeTruthy();
    },
  );
});

describe("[共通:プライバシーポリシー:画面表示]アクセスの記録の説明", () => {
  for (const phrase of [
    "最長7日間残ります",
    "接続元のアドレスを含むことがあります",
    "エラーが起きたときの内容",
    "警告の記録",
  ]) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: "正常系",
        steps: [
          {
            When: [...OPEN_PRIVACY_POLICY_FROM_HOME],
            Then: `プライバシーポリシー画面の見出し『アクセスの記録』の説明に、『${phrase}』と表示される`,
          },
        ],
      },
      async () => {
        await openPrivacyPolicyPage();
        expect(within(findSection("アクセスの記録")).getByText(phrase, { exact: false })).toBeTruthy();
      },
    );
  }

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [...OPEN_PRIVACY_POLICY_FROM_HOME],
          Then: "プライバシーポリシー画面の見出し『アクセスの記録』の説明の、警告の記録についての文に、『入力した内容は入りません』と表示される",
        },
      ],
    },
    async () => {
      await openPrivacyPolicyPage();
      const warningSentence = within(findSection("アクセスの記録")).getByText("警告の記録", { exact: false });
      expect(warningSentence.textContent).toContain("入力した内容は入りません");
    },
  );
});

describe("[共通:プライバシーポリシー:画面表示]利用回数の制限のために保存する内容の説明", () => {
  for (const phrase of ["元の形には戻せない値", "日ごとの操作の回数"]) {
    defineCase(
      {
        種別: "部品間結合テスト",
        正常異常: "正常系",
        steps: [
          {
            When: [...OPEN_PRIVACY_POLICY_FROM_HOME],
            Then: `プライバシーポリシー画面の見出し『利用回数の制限のために保存する内容』の説明に、『${phrase}』を保存すると表示される`,
          },
        ],
      },
      async () => {
        await openPrivacyPolicyPage();
        expect(
          within(findSection("利用回数の制限のために保存する内容")).getByText(phrase, { exact: false }),
        ).toBeTruthy();
      },
    );
  }
});

describe("[共通:プライバシーポリシー:画面表示]事業者と連絡先の説明", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [...OPEN_PRIVACY_POLICY_FROM_HOME],
          Then: "プライバシーポリシー画面の見出し『事業者と連絡先』の説明に、事業者『Ken Yamaneko』と表示される",
        },
      ],
    },
    async () => {
      await openPrivacyPolicyPage();
      expect(within(findSection("事業者と連絡先")).getByText("Ken Yamaneko", { exact: false })).toBeTruthy();
    },
  );
});

describe("[共通:プライバシーポリシー:画面表示]問い合わせフォームへのリンク", () => {
  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [...OPEN_PRIVACY_POLICY_FROM_HOME],
          Then: `プライバシーポリシー画面の『問い合わせフォーム』のリンク先は、問い合わせフォーム『${INQUIRY_FORM_URL}』になる`,
        },
      ],
    },
    async () => {
      await openPrivacyPolicyPage();
      expect(screen.getByRole("link", { name: "問い合わせフォーム" }).getAttribute("href")).toBe(INQUIRY_FORM_URL);
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [...OPEN_PRIVACY_POLICY_FROM_HOME],
          Then: "プライバシーポリシー画面の『問い合わせフォーム』は新しいタブで開く",
        },
      ],
    },
    async () => {
      await openPrivacyPolicyPage();
      expect(screen.getByRole("link", { name: "問い合わせフォーム" }).getAttribute("target")).toBe("_blank");
    },
  );

  defineCase(
    {
      種別: "部品間結合テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [...OPEN_PRIVACY_POLICY_FROM_HOME],
          Then: "プライバシーポリシー画面の『問い合わせフォーム』は、リンク元の情報を渡さずに開く",
        },
      ],
    },
    async () => {
      await openPrivacyPolicyPage();
      const link = screen.getByRole("link", { name: "問い合わせフォーム" });
      expect(link.getAttribute("rel")?.split(" ").sort()).toEqual(["noopener", "noreferrer"]);
    },
  );
});
