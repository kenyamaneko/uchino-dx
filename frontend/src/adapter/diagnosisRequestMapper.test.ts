import type { IndirectTaskItem, ProcessItem } from "@uchino-dx/api-contract";
import { describe, expect } from "vitest";
import {
  createInitialDraft,
  type InputDraft,
  setIssueStatus,
  setStrengthAnswer,
  updateIndirectTaskAnswer,
  updateProcessAnswer,
} from "../domain/draft";
import type { SelectedTasks } from "../domain/progress";
import { setShare } from "../domain/systemizationMix";
import { defineCase } from "../test/defineCase";
import { buildDiagnoseRequest, buildReadProcessLinksRequest } from "./diagnosisRequestMapper";

const valueCreation: ProcessItem = {
  id: "process-value",
  stageId: "s",
  name: "加工方法を決定する",
  diagnosisType: "value_creation",
  businessFormIds: [],
};
const laborSaving: ProcessItem = {
  id: "process-labor",
  stageId: "s",
  name: "加工実績を記録する",
  diagnosisType: "labor_saving",
  businessFormIds: [],
};
const indirectTask: IndirectTaskItem = {
  id: "indirect-invoice",
  category: "お金",
  name: "請求・入金確認",
  checkContent: "請求書の発行",
  adoptionEaseRank: 1,
};

function buildAnsweredDraft(): InputDraft {
  const base: InputDraft = {
    ...createInitialDraft(),
    businessId: "biz-metal",
    strengths: ["  短納期  ", "", "小ロット対応"],
    selectedFormIds: ["form-prime"],
    questions: [
      {
        processId: "process-value",
        strength: "短納期",
        question: "短納期のために、加工方法をどう決めていますか",
        answerExample: "過去の類似案件を確認して決める",
      },
      {
        processId: "process-value",
        strength: "小ロット対応",
        question: "小ロット対応のために、加工方法をどう決めていますか",
        answerExample: "段取り替えの手順を決めて対応する",
      },
    ],
  };
  const withAnswers = setStrengthAnswer(
    setStrengthAnswer(base, "process-value", "短納期", { mode: "text", text: " 過去の案件を参考にする " }),
    "process-value",
    "小ロット対応",
    { mode: "unknown", text: "" },
  );
  const withProcess = updateProcessAnswer(withAnswers, "process-labor", (answer) => ({
    ...setIssueStatus(answer, "yes"),
    issue: { status: "yes", detail: " 手作業で記録している " },
    workload: { dedicated: "2", concurrent: "", concurrentTimeShare: "" },
    systemization: setShare(answer.systemization, "system", 60),
  }));
  return updateIndirectTaskAnswer(withProcess, "indirect-invoice", (answer) => setIssueStatus(answer, "no"));
}

const valueTasks: SelectedTasks = { processes: [valueCreation], indirectTasks: [] };
const laborTasks: SelectedTasks = { processes: [laborSaving], indirectTasks: [] };
const indirectOnlyTasks: SelectedTasks = { processes: [], indirectTasks: [indirectTask] };
const noTasks: SelectedTasks = { processes: [], indirectTasks: [] };

const QUESTIONS_GIVEN =
  "固有プロセス『加工方法を決定する』と強み『短納期』の質問『短納期のために、加工方法をどう決めていますか』、強み『小ロット対応』の質問『小ロット対応のために、加工方法をどう決めていますか』があるとき";
const BOTH_STRENGTHS_QUESTIONS_GIVEN =
  "固有プロセス『加工方法を決定する』と強み『短納期』『小ロット対応』の質問があるとき";
const SHORT_LEAD_TIME_QUESTION_GIVEN = "固有プロセス『加工方法を決定する』と強み『短納期』の質問があるとき";
const SMALL_LOT_QUESTION_GIVEN = "固有プロセス『加工方法を決定する』と強み『小ロット対応』の質問があるとき";
const VALUE_INPUT = "強み『  短納期  』、空欄、『小ロット対応』と、価値創出の固有プロセス『加工方法を決定する』";
const LABOR_INPUT = "省力化の固有プロセス『加工実績を記録する』";
const LABOR_ISSUE_INPUT = `${LABOR_INPUT}と、困りごと『ある』、詳細『 手作業で記録している 』`;
const BUILD_DIAGNOSE = "を指定して、診断の送信内容を組み立てる";
const BUILD_PROCESS_LINKS = "を指定して、プロセスのつながりの読み取りの送信内容を組み立てる";

describe("[本体:事業内容入力:診断の送信]診断の送信内容", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: BOTH_STRENGTHS_QUESTIONS_GIVEN,
          When: [`${VALUE_INPUT}${BUILD_DIAGNOSE}`],
          Then: "強みは、空白を除いた『短納期』『小ロット対応』になる",
        },
      ],
    },
    () => {
      const request = buildDiagnoseRequest(buildAnsweredDraft(), valueTasks);
      expect(request.strengths).toEqual(["短納期", "小ロット対応"]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: QUESTIONS_GIVEN,
          When: [`${VALUE_INPUT}${BUILD_DIAGNOSE}`],
          Then: "価値創出の固有プロセス『加工方法を決定する』の回答は、強み『短納期』への質問『短納期のために、加工方法をどう決めていますか』、強み『小ロット対応』への質問『小ロット対応のために、加工方法をどう決めていますか』を持つ",
        },
      ],
    },
    () => {
      const [answers] = buildDiagnoseRequest(buildAnsweredDraft(), valueTasks).valueCreationProcesses;
      expect(answers?.answers.map((answer) => [answer.strength, answer.question])).toEqual([
        ["短納期", "短納期のために、加工方法をどう決めていますか"],
        ["小ロット対応", "小ロット対応のために、加工方法をどう決めていますか"],
      ]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: SHORT_LEAD_TIME_QUESTION_GIVEN,
          When: [`${VALUE_INPUT}と、強み『短納期』への回答『 過去の案件を参考にする 』${BUILD_DIAGNOSE}`],
          Then: "強み『短納期』への回答は、空白を除いた自由記述『過去の案件を参考にする』になる",
        },
      ],
    },
    () => {
      const [answers] = buildDiagnoseRequest(buildAnsweredDraft(), valueTasks).valueCreationProcesses;
      expect(answers?.answers[0]).toMatchObject({
        strength: "短納期",
        answer: { kind: "text", text: "過去の案件を参考にする" },
      });
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: SMALL_LOT_QUESTION_GIVEN,
          When: [`${VALUE_INPUT}と、強み『小ロット対応』への回答『わからない・特になし』${BUILD_DIAGNOSE}`],
          Then: "強み『小ロット対応』への回答は、『わからない・特になし』になる",
        },
      ],
    },
    () => {
      const [answers] = buildDiagnoseRequest(buildAnsweredDraft(), valueTasks).valueCreationProcesses;
      expect(answers?.answers[1]).toMatchObject({ strength: "小ロット対応", answer: { kind: "unknown" } });
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [`${LABOR_ISSUE_INPUT}${BUILD_DIAGNOSE}`],
          Then: "省力化の固有プロセス『加工実績を記録する』の困りごとは、ありになる",
        },
      ],
    },
    () => {
      const [answer] = buildDiagnoseRequest(buildAnsweredDraft(), laborTasks).laborSavingProcesses;
      expect(answer?.issue.hasIssue).toBe(true);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [`${LABOR_ISSUE_INPUT}${BUILD_DIAGNOSE}`],
          Then: "省力化の固有プロセス『加工実績を記録する』の困りごとの詳細は、空白を除いた『手作業で記録している』になる",
        },
      ],
    },
    () => {
      const [answer] = buildDiagnoseRequest(buildAnsweredDraft(), laborTasks).laborSavingProcesses;
      expect(answer?.issue).toMatchObject({ detail: "手作業で記録している" });
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [`${LABOR_INPUT}と、専任人数『2』${BUILD_DIAGNOSE}`],
          Then: "省力化の固有プロセス『加工実績を記録する』の専任人数は、2 人になる",
        },
      ],
    },
    () => {
      const [answer] = buildDiagnoseRequest(buildAnsweredDraft(), laborTasks).laborSavingProcesses;
      expect(answer?.workload.dedicatedCount).toBe(2);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [`${LABOR_INPUT}と、空欄の兼任人数${BUILD_DIAGNOSE}`],
          Then: "省力化の固有プロセス『加工実績を記録する』の兼任人数は、未入力になる",
        },
      ],
    },
    () => {
      const [answer] = buildDiagnoseRequest(buildAnsweredDraft(), laborTasks).laborSavingProcesses;
      expect(answer?.workload.concurrentCount).toBeNull();
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [`${LABOR_INPUT}と、空欄の時間配分${BUILD_DIAGNOSE}`],
          Then: "省力化の固有プロセス『加工実績を記録する』の時間配分は、未入力になる",
        },
      ],
    },
    () => {
      const [answer] = buildDiagnoseRequest(buildAnsweredDraft(), laborTasks).laborSavingProcesses;
      expect(answer?.workload.concurrentTimeSharePercent).toBeNull();
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [`${LABOR_INPUT}と、システムの割合 60%${BUILD_DIAGNOSE}`],
          Then: "省力化の固有プロセス『加工実績を記録する』のシステム化状況は、紙・口頭 40%、Excel・スプレッドシート 0%、システム 60% になる",
        },
      ],
    },
    () => {
      const [answer] = buildDiagnoseRequest(buildAnsweredDraft(), laborTasks).laborSavingProcesses;
      expect(answer?.systemization).toMatchObject({
        paperAndVerbalPercent: 40,
        spreadsheetPercent: 0,
        systemPercent: 60,
      });
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [`受注形態『元請』${BUILD_DIAGNOSE}`],
          Then: "選んだ形態は、受注形態『元請』になる",
        },
      ],
    },
    () => {
      const request = buildDiagnoseRequest(buildAnsweredDraft(), noTasks);
      expect(request.selectedFormIds).toEqual(["form-prime"]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [`間接業務『請求・入金確認』と、困りごと『ない』${BUILD_DIAGNOSE}`],
          Then: "間接業務『請求・入金確認』の困りごとは、なしになる",
        },
      ],
    },
    () => {
      const request = buildDiagnoseRequest(buildAnsweredDraft(), indirectOnlyTasks);
      expect(request.indirectTasks).toMatchObject([{ indirectTaskId: "indirect-invoice", issue: { hasIssue: false } }]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: "固有プロセス『加工方法を決定する』の質問が0件のとき",
          When: [`${VALUE_INPUT}${BUILD_DIAGNOSE}`],
          Then: "固有プロセス『加工方法を決定する』の回答は、強みごとの回答を持たない",
        },
      ],
    },
    () => {
      const draft: InputDraft = { ...buildAnsweredDraft(), questions: [] };
      const request = buildDiagnoseRequest(draft, valueTasks);
      expect(request.valueCreationProcesses).toMatchObject([{ processId: "process-value", answers: [] }]);
    },
  );
});

describe("[本体:事業内容入力:診断の送信]プロセスのつながりの読み取りの送信内容", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: BOTH_STRENGTHS_QUESTIONS_GIVEN,
          When: [`${VALUE_INPUT}${BUILD_PROCESS_LINKS}`],
          Then: "価値創出の固有プロセス『加工方法を決定する』は、強み『短納期』『小ロット対応』への回答を持つ",
        },
      ],
    },
    () => {
      const [answers] = buildReadProcessLinksRequest(buildAnsweredDraft(), valueTasks).valueCreationProcesses;
      expect(answers?.answers.map((answer) => answer.strength)).toEqual(["短納期", "小ロット対応"]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: BOTH_STRENGTHS_QUESTIONS_GIVEN,
          When: [`${VALUE_INPUT}${BUILD_PROCESS_LINKS}`],
          Then: "価値創出の固有プロセス『加工方法を決定する』のシステム化状況は、紙・口頭 100%、Excel・スプレッドシート 0%、システム 0% になる",
        },
      ],
    },
    () => {
      const [answers] = buildReadProcessLinksRequest(buildAnsweredDraft(), valueTasks).valueCreationProcesses;
      expect(answers?.systemization).toMatchObject({
        paperAndVerbalPercent: 100,
        spreadsheetPercent: 0,
        systemPercent: 0,
      });
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [`${LABOR_INPUT}と、システムの割合 60%${BUILD_PROCESS_LINKS}`],
          Then: "省力化の固有プロセス『加工実績を記録する』は、固有プロセスと、紙・口頭 40%・Excel・スプレッドシート 0%・システム 60%・データ分析なし・データ連携なしのシステム化状況だけを持つ",
        },
      ],
    },
    () => {
      const [answer] = buildReadProcessLinksRequest(buildAnsweredDraft(), laborTasks).laborSavingProcesses;
      expect(answer).toEqual({
        processId: "process-labor",
        systemization: {
          paperAndVerbalPercent: 40,
          spreadsheetPercent: 0,
          systemPercent: 60,
          usesDataAnalysis: false,
          usesDataLinkage: false,
        },
      });
    },
  );
});
