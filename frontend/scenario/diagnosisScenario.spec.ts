import assert from "node:assert/strict";
import { expect, type Page, test } from "@playwright/test";
import { FAKE_CLAUDE_CONTROL_PATHS, type RecordedClaudeCall } from "./fakeClaudeServer";
import { SCENARIO_URL_KEYS } from "./globalSetup";
import { defineHomeToDiagnosisResultCase } from "./homeToDiagnosisResultCase";
import { defineScenarioCase } from "./scenarioCase";

const BUSINESS_OPTION = "石膏ボード製造 — 製造業";
const STRENGTH = "品質が安定している";
const VALUE_CREATION_PROCESSES = [
  "建築用途に合う厚さ、寸法、製品の性能を決める",
  "石膏原料を受け入れて状態を確認し、粉砕・焼成する",
  "焼成石膏を水や添加材と混ぜ、表裏の原紙で挟んで成形する",
] as const;
const LABOR_SAVING_PROCESS = "硬化した板を所定の寸法に切断し、乾燥する";
const INDIRECT_TASK = "給与計算";
const CRAFT_ANSWER = "過去の記録を見直して決めている";

function requireEnvironment(key: string): string {
  const value = process.env[key];
  assert(value !== undefined, `環境変数 ${key} が無い。globalSetup が設定する`);
  return value;
}

test.use({ baseURL: process.env[SCENARIO_URL_KEYS.appUrl] });

test.beforeEach(async ({ request }) => {
  const response = await request.post(
    `${requireEnvironment(SCENARIO_URL_KEYS.fakeClaudeUrl)}${FAKE_CLAUDE_CONTROL_PATHS.reset}`,
  );
  expect(response.ok()).toBe(true);
});

async function setAiFailure(request: Page["request"], isFailing: boolean): Promise<void> {
  const response = await request.post(
    `${requireEnvironment(SCENARIO_URL_KEYS.fakeClaudeUrl)}${FAKE_CLAUDE_CONTROL_PATHS.failure}`,
    {
      data: { isFailing },
    },
  );
  expect(response.ok()).toBe(true);
}

async function setCoreness(request: Page["request"], coreness: number): Promise<void> {
  const response = await request.post(
    `${requireEnvironment(SCENARIO_URL_KEYS.fakeClaudeUrl)}${FAKE_CLAUDE_CONTROL_PATHS.coreness}`,
    {
      data: { coreness },
    },
  );
  expect(response.ok()).toBe(true);
}

async function listAiCalls(request: Page["request"]): Promise<readonly RecordedClaudeCall[]> {
  const response = await request.get(
    `${requireEnvironment(SCENARIO_URL_KEYS.fakeClaudeUrl)}${FAKE_CLAUDE_CONTROL_PATHS.calls}`,
  );
  return ((await response.json()) as { calls: RecordedClaudeCall[] }).calls;
}

async function startDiagnosis(page: Page): Promise<void> {
  await page.goto("/");
  await page.getByRole("button", { name: "診断を始める" }).click();
  await expect(page.getByRole("heading", { name: "事業概要" })).toBeVisible();
}

async function completeOverview(page: Page): Promise<void> {
  await page.getByRole("combobox", { name: "ビジネスの候補" }).selectOption({ label: BUSINESS_OPTION });
  await page.getByLabel("1つ目（必須）").fill(STRENGTH);
  for (const name of [...VALUE_CREATION_PROCESSES, LABOR_SAVING_PROCESS]) {
    await page.getByRole("checkbox", { name, exact: true }).check();
  }
  await page.getByRole("button", { name: "次へ →" }).click();
  await expect(page.getByRole("heading", { name: "事業部門" })).toBeVisible();
}

async function openFirstQuestion(page: Page): Promise<void> {
  await page.getByRole("button", { name: `${VALUE_CREATION_PROCESSES[0]}、未回答` }).click();
}

async function answerValueCreationProcesses(page: Page): Promise<void> {
  for (const name of VALUE_CREATION_PROCESSES) {
    await page.getByRole("button", { name: `${name}、未回答` }).click();
    await page.getByLabel("具体的な工夫").fill(CRAFT_ANSWER);
  }
}

async function goToIndirectDepartment(page: Page): Promise<void> {
  await page.getByRole("button", { name: "次へ →" }).click();
  await expect(page.getByRole("heading", { name: "間接部門" })).toBeVisible();
}

async function completeDivisionWithIssue(page: Page): Promise<void> {
  await answerValueCreationProcesses(page);
  await page.getByRole("button", { name: `${LABOR_SAVING_PROCESS}、未回答` }).click();
  await page.getByRole("radio", { name: "ある" }).check();
  await page.getByLabel("どのようなことに困っていますか？").fill("手作業で時間がかかる");
  await page.getByLabel("専任の担当者（人）").fill("2");
  await goToIndirectDepartment(page);
}

async function completeDivisionWithoutIssue(page: Page): Promise<void> {
  await answerValueCreationProcesses(page);
  await page.getByRole("button", { name: `${LABOR_SAVING_PROCESS}、未回答` }).click();
  await page.getByRole("radio", { name: "ない" }).check();
  await goToIndirectDepartment(page);
}

async function completeIndirect(page: Page): Promise<void> {
  await page.getByRole("checkbox", { name: INDIRECT_TASK, exact: true }).check();
  const section = page.getByRole("region", { name: `${INDIRECT_TASK}の回答` });
  await section.getByRole("radio", { name: "ある" }).check();
  await section.getByLabel("どのようなことに困っていますか？").fill("紙で集計している");
  await section.getByLabel("専任の担当者（人）").fill("1");
}

async function submitDiagnosis(page: Page): Promise<void> {
  await page.getByRole("button", { name: "診断する" }).click();
}

const VALUE_CREATION_LIST = VALUE_CREATION_PROCESSES.map((name) => `『${name}』`).join("");
const FIRST_QUESTION = `${VALUE_CREATION_PROCESSES[0]}のプロセスで、${STRENGTH}のために工夫していることを教えてください。`;
const FIRST_ANSWER_EXAMPLE = `${VALUE_CREATION_PROCESSES[0]}で、過去の記録を見直している`;
const AI_FAILURE_MESSAGE = "AIによる処理に失敗しました。入力内容は残っています。時間をおいて、もう一度お試しください";
const CORENESS_3_GIVEN = "AIが、どの価値創出の業務のコア度も3点と採点するとき";
const NO_PROPOSAL_NOTICE = "今回の回答では、提案の対象になる業務はありませんでした。";
const NO_PROPOSAL_NOTICE_PATTERN = /対象になる業務はありませんでした/;
const AI_FAILURE_PATTERN = /AIによる処理に失敗しました/;
const NO_RELATED_PROCESS_REASON_PATTERN = /関連するプロセスを見つけられませんでした/;
const NO_LABOR_SAVING_REASON_PATTERN = /困りごとのある業務がありませんでした/;
const NO_RELATED_PROCESS_REASON = "強みと関連するプロセスを見つけられませんでした。";
const NO_LABOR_SAVING_REASON = "困りごとのある業務がありませんでした。";
const SUBMIT_OPERATION = "間接部門で、『診断する』を押す";
const RELOAD_OPERATION = "ブラウザを再読み込みする";
const OPEN_FIRST_QUESTION_OPERATION = `事業部門で、価値創出の業務『${VALUE_CREATION_PROCESSES[0]}』を開く`;
const INDIRECT_OPERATIONS = [
  `間接部門で、間接業務『${INDIRECT_TASK}』を選ぶ`,
  `間接部門で、間接業務『${INDIRECT_TASK}』の困りごとに『ある』を選ぶ`,
  `間接部門で、間接業務『${INDIRECT_TASK}』の困りごとの内容に『紙で集計している』を入力する`,
  `間接部門で、間接業務『${INDIRECT_TASK}』の専任の担当者に1を入力する`,
] as const;

const HOME_STEP = {
  When: ["ホーム画面を開く", "ホーム画面で、『診断を始める』を押す"],
  Then: "診断の入力画面の事業概要が表示される",
} as const;

const OVERVIEW_STEP = {
  When: [
    `事業概要で、ビジネス『${BUSINESS_OPTION}』を選ぶ`,
    `事業概要で、強みの1つ目に『${STRENGTH}』を入力する`,
    `事業概要で、事業部門の業務${VALUE_CREATION_LIST}『${LABOR_SAVING_PROCESS}』を選ぶ`,
    "事業概要で、『次へ →』を押す",
  ],
  Then: "診断の入力画面の事業部門が表示される",
} as const;

const DIVISION_STEP = {
  When: [
    `事業部門で、価値創出の業務${VALUE_CREATION_LIST}の具体的な工夫に『${CRAFT_ANSWER}』を入力する`,
    `事業部門で、省力化の業務『${LABOR_SAVING_PROCESS}』の困りごとに『ある』を選ぶ`,
    `事業部門で、省力化の業務『${LABOR_SAVING_PROCESS}』の困りごとの内容に『手作業で時間がかかる』を入力する`,
    `事業部門で、省力化の業務『${LABOR_SAVING_PROCESS}』の専任の担当者に2を入力する`,
    "事業部門で、『次へ →』を押す",
  ],
  Then: "診断の入力画面の間接部門が表示される",
} as const;

const DIVISION_WITHOUT_TROUBLE_STEP = {
  When: [
    `事業部門で、価値創出の業務${VALUE_CREATION_LIST}の具体的な工夫に『${CRAFT_ANSWER}』を入力する`,
    `事業部門で、省力化の業務『${LABOR_SAVING_PROCESS}』の困りごとに『ない』を選ぶ`,
    "事業部門で、『次へ →』を押す",
  ],
  Then: "診断の入力画面の間接部門が表示される",
} as const;

const SUBMIT_STEP_WHEN = [...INDIRECT_OPERATIONS, SUBMIT_OPERATION] as const;

async function reachDiagnosisResult(page: Page): Promise<void> {
  await startDiagnosis(page);
  await completeOverview(page);
  await completeDivisionWithIssue(page);
  await completeIndirect(page);
  await submitDiagnosis(page);
}

async function reachNoProposalResult(page: Page, request: Page["request"]): Promise<void> {
  await startDiagnosis(page);
  await completeOverview(page);
  await completeDivisionWithoutIssue(page);
  await setCoreness(request, 0);
  await submitDiagnosis(page);
}

const findResultHeading = (page: Page, name: string) => page.getByRole("heading", { name, level: 2 });

test.describe("[シナリオ:診断結果を得る:通常の動線]ホーム画面から事業部門", () => {
  const firstQuestionRows = [
    {
      given: `AIが、事業部門の価値創出の業務『${VALUE_CREATION_PROCESSES[0]}』と強み『${STRENGTH}』の質問として『${FIRST_QUESTION}』を生成するとき`,
      result: `事業部門の『${VALUE_CREATION_PROCESSES[0]}』に、質問『${FIRST_QUESTION}』が表示される`,
      verify: (page: Page) => expect(page.getByRole("group", { name: FIRST_QUESTION })).toBeVisible(),
    },
    {
      given: `AIが、事業部門の価値創出の業務『${VALUE_CREATION_PROCESSES[0]}』と強み『${STRENGTH}』の回答例として『${FIRST_ANSWER_EXAMPLE}』を生成するとき`,
      result: `事業部門の『${VALUE_CREATION_PROCESSES[0]}』の質問に、回答例『${FIRST_ANSWER_EXAMPLE}』が表示される`,
      verify: (page: Page) => expect(page.getByText(`回答例：${FIRST_ANSWER_EXAMPLE}`)).toBeVisible(),
    },
  ] as const;
  for (const { given, result, verify } of firstQuestionRows) {
    defineScenarioCase(
      {
        環境: ["ローカル"],
        正常異常: "正常系",
        steps: [HOME_STEP, OVERVIEW_STEP, { Given: given, When: [OPEN_FIRST_QUESTION_OPERATION], Then: result }],
      },
      async ({ page }) => {
        await startDiagnosis(page);
        await completeOverview(page);
        await openFirstQuestion(page);
        await verify(page);
      },
    );
  }
});

test.describe("[シナリオ:診断結果を得る:通常の動線]ホーム画面から診断結果画面", () => {
  defineHomeToDiagnosisResultCase();

  const resultHeadingRows = ["貴社のプロセス", "間接部門"] as const;
  for (const heading of resultHeadingRows) {
    defineScenarioCase(
      {
        環境: ["ローカル"],
        正常異常: "正常系",
        steps: [
          HOME_STEP,
          OVERVIEW_STEP,
          DIVISION_STEP,
          { When: SUBMIT_STEP_WHEN, Then: `診断結果の『${heading}』の見出しが表示される` },
        ],
      },
      async ({ page }) => {
        await reachDiagnosisResult(page);
        await expect(findResultHeading(page, heading)).toBeVisible();
      },
    );
  }

  defineScenarioCase(
    {
      環境: ["ローカル"],
      正常異常: "正常系",
      steps: [
        HOME_STEP,
        OVERVIEW_STEP,
        DIVISION_STEP,
        { Given: CORENESS_3_GIVEN, When: SUBMIT_STEP_WHEN, Then: "診断結果の『攻めの投資』の見出しが表示される" },
        { When: [RELOAD_OPERATION], Then: "診断結果の『攻めの投資』の見出しが表示される" },
      ],
    },
    async ({ page }) => {
      await reachDiagnosisResult(page);
      await expect(findResultHeading(page, "攻めの投資")).toBeVisible();
      await page.reload();
      await expect(findResultHeading(page, "攻めの投資")).toBeVisible();
    },
  );

  defineScenarioCase(
    {
      環境: ["ローカル"],
      正常異常: "正常系",
      steps: [
        HOME_STEP,
        OVERVIEW_STEP,
        DIVISION_STEP,
        {
          Given: "AIが、事業部門で選んだ4件の業務を順につなぐ3組のプロセスのつながりを読み取るとき",
          When: SUBMIT_STEP_WHEN,
          Then: "診断結果の貴社のプロセスに、つながりの矢印が3本描かれる",
        },
      ],
    },
    async ({ page }) => {
      await reachDiagnosisResult(page);
      await expect(page.getByRole("figure", { name: "プロセスのつながり 3本", exact: true })).toBeVisible();
    },
  );

  defineScenarioCase(
    {
      環境: ["ローカル"],
      正常異常: "正常系",
      steps: [
        HOME_STEP,
        OVERVIEW_STEP,
        DIVISION_STEP,
        {
          When: SUBMIT_STEP_WHEN,
          Then: "AI に、質問の生成、コア度の採点、プロセスのつながりの読み取り、間接業務の困りごとの読み取り、提案の作成のリクエストが、1回ずつ届く",
        },
        {
          When: [RELOAD_OPERATION],
          Then: "AI に届いたリクエストは、再読み込みの後も、質問の生成、コア度の採点、間接業務の困りごとの読み取り、提案の作成、プロセスのつながりの読み取りの順の5件のままになる",
        },
      ],
    },
    async ({ page, request }) => {
      await reachDiagnosisResult(page);
      await findResultHeading(page, "攻めの投資").waitFor();
      const callsBeforeReload = await listAiCalls(request);
      expect(callsBeforeReload.map((call) => call.kind).sort()).toEqual(
        ["coreness", "indirectTasks", "processLinks", "proposals", "questions"].sort(),
      );
      await page.reload();
      await expect(findResultHeading(page, "攻めの投資")).toBeVisible();
      expect((await listAiCalls(request)).map((call) => call.kind)).toEqual([
        "questions",
        "coreness",
        "indirectTasks",
        "proposals",
        "processLinks",
      ]);
    },
  );
});

test.describe("[シナリオ:診断結果を得る:異常から回復して目的を達成する動線]ホーム画面から診断結果画面", () => {
  const createAiUnavailableStep = (result: string) =>
    ({ Given: "AIを利用できないとき", When: SUBMIT_STEP_WHEN, Then: result }) as const;
  const createAiAvailableAgainStep = (result: string) =>
    ({ Given: "AIを利用できるようになったとき", When: [SUBMIT_OPERATION], Then: result }) as const;
  const createAiAvailableAgainWithCoreness3Step = (result: string) =>
    ({
      Given: "AIを利用できるようになり、AIが、どの価値創出の業務のコア度も3点と採点するとき",
      When: [SUBMIT_OPERATION],
      Then: result,
    }) as const;

  defineScenarioCase(
    {
      環境: ["ローカル"],
      正常異常: "異常系",
      観点: ["外部依存の失敗", "回復確認"],
      steps: [
        HOME_STEP,
        OVERVIEW_STEP,
        DIVISION_STEP,
        createAiUnavailableStep(`間接部門に『${AI_FAILURE_MESSAGE}』と表示される`),
        createAiAvailableAgainWithCoreness3Step("診断結果の『攻めの投資』の見出しが表示される"),
      ],
    },
    async ({ page, request }) => {
      await startDiagnosis(page);
      await completeOverview(page);
      await completeDivisionWithIssue(page);
      await completeIndirect(page);

      await setAiFailure(request, true);
      await submitDiagnosis(page);
      await expect(page.getByText(AI_FAILURE_PATTERN)).toBeVisible();

      await setAiFailure(request, false);
      await submitDiagnosis(page);
      await expect(findResultHeading(page, "攻めの投資")).toBeVisible();
    },
  );

  defineScenarioCase(
    {
      環境: ["ローカル"],
      正常異常: "異常系",
      観点: ["外部依存の失敗", "回復確認"],
      steps: [
        HOME_STEP,
        OVERVIEW_STEP,
        DIVISION_STEP,
        createAiUnavailableStep(`間接部門に『${AI_FAILURE_MESSAGE}』と表示される`),
        createAiAvailableAgainStep(`診断結果画面に『${AI_FAILURE_MESSAGE}』と表示されない`),
      ],
    },
    async ({ page, request }) => {
      await startDiagnosis(page);
      await completeOverview(page);
      await completeDivisionWithIssue(page);
      await completeIndirect(page);

      await setAiFailure(request, true);
      await submitDiagnosis(page);
      await expect(page.getByText(AI_FAILURE_PATTERN)).toBeVisible();

      await setAiFailure(request, false);
      await submitDiagnosis(page);
      await findResultHeading(page, "攻めの投資").waitFor();
      await expect(page.getByText(AI_FAILURE_PATTERN)).toHaveCount(0);
    },
  );
});

test.describe("[シナリオ:診断結果を得る:最終的にエラーになる動線]ホーム画面から間接部門", () => {
  defineScenarioCase(
    {
      環境: ["ローカル"],
      正常異常: "異常系",
      観点: ["外部依存の失敗"],
      steps: [
        HOME_STEP,
        OVERVIEW_STEP,
        DIVISION_STEP,
        {
          Given: "AIを利用できないとき",
          When: SUBMIT_STEP_WHEN,
          Then: `間接部門に『${AI_FAILURE_MESSAGE}』と表示される`,
        },
      ],
    },
    async ({ page, request }) => {
      await startDiagnosis(page);
      await completeOverview(page);
      await completeDivisionWithIssue(page);
      await completeIndirect(page);

      await setAiFailure(request, true);
      await submitDiagnosis(page);
      await expect(page.getByText(AI_FAILURE_PATTERN)).toBeVisible();
    },
  );
});

test.describe("[シナリオ:診断結果を得る:通常の動線]ホーム画面から提案が無い診断結果画面", () => {
  const createNoProposalStep = (result: string) =>
    ({
      Given: "AIが、どの価値創出の業務のコア度も0点と採点し、間接業務を1件も選んでいないとき",
      When: [SUBMIT_OPERATION],
      Then: result,
    }) as const;

  const noProposalRows = [
    {
      result: `診断結果に、『${NO_PROPOSAL_NOTICE}』が表示される`,
      verify: (page: Page) => expect(page.getByText(NO_PROPOSAL_NOTICE_PATTERN)).toBeVisible(),
    },
    {
      result: `診断結果に、理由『${NO_RELATED_PROCESS_REASON}』が表示される`,
      verify: (page: Page) => expect(page.getByText(NO_RELATED_PROCESS_REASON_PATTERN)).toBeVisible(),
    },
    {
      result: `診断結果に、理由『${NO_LABOR_SAVING_REASON}』が表示される`,
      verify: (page: Page) => expect(page.getByText(NO_LABOR_SAVING_REASON_PATTERN)).toBeVisible(),
    },
    {
      result: "診断結果の『攻めの投資』の見出しは表示されない",
      verify: async (page: Page) => {
        await page.getByText(NO_PROPOSAL_NOTICE_PATTERN).waitFor();
        await expect(findResultHeading(page, "攻めの投資")).toHaveCount(0);
      },
    },
    {
      result: "診断結果の『守りの投資』の見出しは表示されない",
      verify: async (page: Page) => {
        await page.getByText(NO_PROPOSAL_NOTICE_PATTERN).waitFor();
        await expect(findResultHeading(page, "守りの投資")).toHaveCount(0);
      },
    },
  ] as const;
  for (const { result, verify } of noProposalRows) {
    defineScenarioCase(
      {
        環境: ["ローカル"],
        正常異常: "正常系",
        観点: ["件数・有無"],
        steps: [HOME_STEP, OVERVIEW_STEP, DIVISION_WITHOUT_TROUBLE_STEP, createNoProposalStep(result)],
      },
      async ({ page, request }) => {
        await reachNoProposalResult(page, request);
        await verify(page);
      },
    );
  }
});
