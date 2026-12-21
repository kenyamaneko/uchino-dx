import { expect } from "@playwright/test";
import { test } from "./localScenarioTest";
import { findInputScreen } from "./screenOperations";
import { defineCase } from "./testCase";

const PROCESSING_PROCESS_ID = "01900000-0000-7000-8000-000000000621";

test.describe("[シナリオテスト]受注形態のビジネスで提案がない理由を知る", () => {
  defineCase(
    test,
    {
      steps: [
        {
          Given: "本日、誰も質問の生成・診断の送信・プロセスのつながりの読み取りを行っていないとき",
          When: [
            "ホーム画面で「診断を始める」を押す",
            "事業概要で「業種」の「製造業」を選ぶ",
            "事業概要の「ビジネスの候補」で「テスト金属加工」を選ぶ",
          ],
          Then: "事業概要に「貴社が行っている受注形態（1つ以上選択）」と「元請」「下請」が表示される",
        },
        {
          When: [
            "事業概要で「下請」を選ぶ",
            "事業概要で業務「加工方法を決定する」を選ぶ",
            "事業概要で業務「作業日報を集計する」を選ぶ",
            "事業概要の「1つ目（必須）」に「短納期」を入力する",
            "事業概要で「次へ →」を押す",
          ],
          Then: "事業部門に質問「加工方法を決定するのプロセスで、短納期のために何を工夫していますか」と「回答例：図面の受領日に加工の順番を決める」が表示される",
        },
        {
          When: [
            "事業部門の「回答の選択」で「わからない・特になし」を選ぶ",
            "事業部門で「次の業務へ →」を押す",
            "事業部門で「ない」を選ぶ",
            "事業部門で「次へ →」を押す",
            "間接部門で間接業務を選ばずに「診断する」を押す",
          ],
          Then: "診断結果画面に、「提案の対象になる業務はありません」「強みと関連するプロセスを見つけられません」「困りごとのある業務がありません」、「加工方法を決定する」の「3点中0点」、「作業日報を集計する」の「評価なし」、「プロセスのつながり 0本」、「回答された間接業務はありません」が表示される",
        },
      ],
    },
    async ({ page, appUrl, claude }) => {
      claude.answers = {
        questions: {
          [PROCESSING_PROCESS_ID]: {
            question: "加工方法を決定するのプロセスで、短納期のために何を工夫していますか",
            answerExample: "図面の受領日に加工の順番を決める",
          },
        },
        links: [],
      };
      const overview = findInputScreen(page, "事業概要");
      const division = findInputScreen(page, "事業部門");
      const indirect = findInputScreen(page, "間接部門");

      await test.step("ステップ 1", async () => {
        await page.goto(appUrl);
        await page.getByRole("button", { name: "診断を始める" }).click();
        await overview.getByRole("combobox", { name: "業種" }).selectOption({ label: "製造業" });
        await overview.getByRole("combobox", { name: "ビジネスの候補" }).selectOption({ label: "テスト金属加工" });

        await expect(overview.getByText("貴社が行っている受注形態（1つ以上選択）")).toBeVisible();
        await expect(overview.getByRole("checkbox", { name: "元請" })).toBeVisible();
        await expect(overview.getByRole("checkbox", { name: "下請" })).toBeVisible();
      });

      await test.step("ステップ 2", async () => {
        await overview.getByRole("checkbox", { name: "下請" }).check();
        await overview.getByRole("checkbox", { name: "加工方法を決定する" }).check();
        await overview.getByRole("checkbox", { name: "作業日報を集計する" }).check();
        await overview.getByRole("textbox", { name: "1つ目（必須）" }).fill("短納期");
        await overview.getByRole("button", { name: "次へ →", exact: true }).click();

        await expect(
          division.getByText("加工方法を決定するのプロセスで、短納期のために何を工夫していますか"),
        ).toBeVisible();
        await expect(division.getByText("回答例：図面の受領日に加工の順番を決める")).toBeVisible();
      });

      await test.step("ステップ 3", async () => {
        await division.getByRole("combobox", { name: "回答の選択" }).selectOption({ label: "わからない・特になし" });
        await division.getByRole("button", { name: "次の業務へ →" }).click();
        await division.getByRole("radio", { name: "ない" }).check();
        await division.getByRole("button", { name: "次へ →", exact: true }).click();
        await indirect.getByRole("button", { name: "診断する" }).click();

        await expect(page.getByText("提案の対象になる業務はありません")).toBeVisible();
        await expect(page.getByText("強みと関連するプロセスを見つけられません")).toBeVisible();
        await expect(page.getByText("困りごとのある業務がありません")).toBeVisible();
        const processingRow = page
          .getByRole("row")
          .filter({ has: page.getByRole("rowheader", { name: "加工方法を決定する" }) });
        await expect(processingRow.getByRole("img", { name: "3点中0点" })).toBeVisible();
        const dailyReportRow = page
          .getByRole("row")
          .filter({ has: page.getByRole("rowheader", { name: "作業日報を集計する" }) });
        await expect(dailyReportRow).toContainText("評価なし");
        await expect(page.getByRole("figure", { name: "プロセスのつながり 0本" })).toBeVisible();
        await expect(page.getByText("回答された間接業務はありません")).toBeVisible();
      });
    },
  );
});
