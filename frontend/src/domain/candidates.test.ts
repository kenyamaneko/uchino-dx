import type { BusinessChoice, BusinessFormChoice, IndustryChoice, ProcessItem } from "@uchino-dx/api-contract";
import { describe, expect } from "vitest";
import { defineCase } from "../test/defineCase";
import { filterBusinessOptions, listCandidateProcesses, listNeededForms } from "./candidates";

const industries: IndustryChoice[] = [
  { id: "ind-manufacturing", code: "E", name: "製造業" },
  { id: "ind-construction", code: "D", name: "建設業" },
];

function buildBusiness(id: string, name: string, industryId: string): BusinessChoice {
  return { id, name, industryId, businessModelId: "model", hasSalesForm: false, hasContractForm: false };
}

const businesses: BusinessChoice[] = [
  buildBusiness("biz-metal", "金属加工", "ind-manufacturing"),
  buildBusiness("biz-bakery", "製パン・菓子製造", "ind-manufacturing"),
  buildBusiness("biz-house", "住宅建築", "ind-construction"),
  buildBusiness("biz-ec", "ECサイト運営", "ind-manufacturing"),
];

const BUSINESS_GIVEN =
  "業種『製造業』にビジネス『金属加工』『製パン・菓子製造』『ECサイト運営』が、業種『建設業』にビジネス『住宅建築』が登録されているとき";

describe("[本体:事業内容入力:事業概要]ビジネスの検索", () => {
  const WHEN_ALL_INDUSTRIES = "未選択の業種と空の検索語を指定して、ビジネスの候補を絞り込む";
  const WHEN_CONSTRUCTION = "業種『建設業』と空の検索語を指定して、ビジネスの候補を絞り込む";

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: BUSINESS_GIVEN,
          When: [WHEN_ALL_INDUSTRIES],
          Then: "候補は、『金属加工』『製パン・菓子製造』『住宅建築』『ECサイト運営』の4件になる",
        },
      ],
    },
    () => {
      const options = filterBusinessOptions({ businesses, industries, industryId: "", query: "" });
      expect(options.map((option) => option.value)).toEqual(["biz-metal", "biz-bakery", "biz-house", "biz-ec"]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: BUSINESS_GIVEN,
          When: [WHEN_ALL_INDUSTRIES],
          Then: "候補の表示は、『金属加工 — 製造業』『製パン・菓子製造 — 製造業』『住宅建築 — 建設業』『ECサイト運営 — 製造業』になる",
        },
      ],
    },
    () => {
      const options = filterBusinessOptions({ businesses, industries, industryId: "", query: "" });
      expect(options.map((option) => option.label)).toEqual([
        "金属加工 — 製造業",
        "製パン・菓子製造 — 製造業",
        "住宅建築 — 建設業",
        "ECサイト運営 — 製造業",
      ]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: BUSINESS_GIVEN,
          When: [WHEN_CONSTRUCTION],
          Then: "候補は、『住宅建築』だけになる",
        },
      ],
    },
    () => {
      const options = filterBusinessOptions({ businesses, industries, industryId: "ind-construction", query: "" });
      expect(options.map((option) => option.value)).toEqual(["biz-house"]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: BUSINESS_GIVEN,
          When: [WHEN_CONSTRUCTION],
          Then: "候補の表示は、『住宅建築』になる",
        },
      ],
    },
    () => {
      const options = filterBusinessOptions({ businesses, industries, industryId: "ind-construction", query: "" });
      expect(options.map((option) => option.label)).toEqual(["住宅建築"]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["同値分割"],
      steps: [
        {
          Given: BUSINESS_GIVEN,
          When: ["未選択の業種と、全角の小文字の検索語『ｅｃ』を指定して、ビジネスの候補を絞り込む"],
          Then: "候補は、『ECサイト運営』だけになる",
        },
      ],
    },
    () => {
      const options = filterBusinessOptions({ businesses, industries, industryId: "", query: "ｅｃ" });
      expect(options.map((option) => option.value)).toEqual(["biz-ec"]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: BUSINESS_GIVEN,
          When: ["未選択の業種と、検索語『宇宙』を指定して、ビジネスの候補を絞り込む"],
          Then: "候補は0件になる",
        },
      ],
    },
    () => {
      expect(filterBusinessOptions({ businesses, industries, industryId: "", query: "宇宙" })).toEqual([]);
    },
  );
});

const forms: BusinessFormChoice[] = [
  { id: "form-store", formGroup: "sales", name: "店舗" },
  { id: "form-prime", formGroup: "contract", name: "元請" },
  { id: "form-sub", formGroup: "contract", name: "下請" },
];

function buildProcess(id: string, name: string, businessFormIds: string[]): ProcessItem {
  return { id, stageId: "stage", name, diagnosisType: "value_creation", businessFormIds };
}

const processes: ProcessItem[] = [
  buildProcess("process-common", "工事の見積を作る", []),
  buildProcess("process-prime", "施主と契約する", ["form-prime"]),
  buildProcess("process-sub", "元請から発注を受ける", ["form-sub"]),
  buildProcess("process-both", "工事の工程を管理する", ["form-prime", "form-sub"]),
];

const neededFormIds = ["form-prime", "form-sub"];

const PROCESS_GIVEN =
  "受注形態『元請』『下請』を選ぶビジネスに、適用形態が無い固有プロセス『工事の見積を作る』、適用形態が『元請』の固有プロセス『施主と契約する』、適用形態が『下請』の固有プロセス『元請から発注を受ける』、適用形態が『元請』と『下請』の固有プロセス『工事の工程を管理する』が登録されているとき";

describe("[本体:事業内容入力:事業部門]固有プロセスの候補", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: PROCESS_GIVEN,
          When: ["受注形態を1つも指定せず、事業部門の固有プロセスの候補を絞り込む"],
          Then: "候補は0件になる",
        },
      ],
    },
    () => {
      expect(listCandidateProcesses(processes, neededFormIds, [])).toEqual([]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["同値分割"],
      steps: [
        {
          Given: PROCESS_GIVEN,
          When: ["受注形態『元請』を指定して、事業部門の固有プロセスの候補を絞り込む"],
          Then: "候補は、『工事の見積を作る』『施主と契約する』『工事の工程を管理する』になる",
        },
      ],
    },
    () => {
      const names = listCandidateProcesses(processes, neededFormIds, ["form-prime"]).map((process) => process.name);
      expect(names).toEqual(["工事の見積を作る", "施主と契約する", "工事の工程を管理する"]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["同値分割"],
      steps: [
        {
          Given: PROCESS_GIVEN,
          When: ["受注形態『元請』と『下請』を指定して、事業部門の固有プロセスの候補を絞り込む"],
          Then: "候補は、『工事の見積を作る』『施主と契約する』『元請から発注を受ける』『工事の工程を管理する』になる",
        },
      ],
    },
    () => {
      const names = listCandidateProcesses(processes, neededFormIds, ["form-prime", "form-sub"]).map(
        (process) => process.name,
      );
      expect(names).toEqual(["工事の見積を作る", "施主と契約する", "元請から発注を受ける", "工事の工程を管理する"]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["同値分割"],
      steps: [
        {
          Given:
            "形態を選ぶ必要がないビジネスに、適用形態が無い固有プロセス『受注を登録する』『請求書を発行する』が登録されているとき",
          When: ["形態を1つも指定せず、事業部門の固有プロセスの候補を絞り込む"],
          Then: "候補は、『受注を登録する』『請求書を発行する』になる",
        },
      ],
    },
    () => {
      const withoutForms = [
        buildProcess("process-a", "受注を登録する", []),
        buildProcess("process-b", "請求書を発行する", []),
      ];
      expect(listCandidateProcesses(withoutForms, [], []).map((process) => process.name)).toEqual([
        "受注を登録する",
        "請求書を発行する",
      ]);
    },
  );
});

describe("[本体:事業内容入力:事業概要]ビジネスが選ぶ形態の一覧", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "販売形態『店舗』と、受注形態『元請』『下請』が登録されているとき",
          When: ["販売形態だけを選ぶビジネスを指定して、選ぶ形態の一覧を取り出す"],
          Then: "一覧は、販売形態『店舗』だけになる",
        },
      ],
    },
    () => {
      const business: BusinessChoice = { ...buildBusiness("biz", "小売店", "ind"), hasSalesForm: true };
      expect(listNeededForms(business, forms).map((form) => form.name)).toEqual(["店舗"]);
    },
  );
});
