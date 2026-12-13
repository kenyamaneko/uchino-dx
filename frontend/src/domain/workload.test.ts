import { describe, expect } from "vitest";
import { defineCase } from "../test/defineCase";
import { toWorkload } from "./workload";

function buildDraft(dedicated: string, concurrent: string, concurrentTimeShare: string) {
  return { dedicated, concurrent, concurrentTimeShare };
}

const WHEN_CONVERT_TO_DIAGNOSIS_HEADCOUNT = "専任人数2人、兼任人数と時間配分が空欄の入力欄を、診断に送る人数にする";

describe("[本体:事業内容入力:診断の送信]診断に送る人数への変換", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          When: [WHEN_CONVERT_TO_DIAGNOSIS_HEADCOUNT],
          Then: "専任人数は2人になる",
        },
      ],
    },
    () => {
      expect(toWorkload(buildDraft("2", "", "")).dedicatedCount).toBe(2);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          When: [WHEN_CONVERT_TO_DIAGNOSIS_HEADCOUNT],
          Then: "兼任人数は未入力になる",
        },
      ],
    },
    () => {
      expect(toWorkload(buildDraft("2", "", "")).concurrentCount).toBeNull();
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          When: [WHEN_CONVERT_TO_DIAGNOSIS_HEADCOUNT],
          Then: "時間配分は未入力になる",
        },
      ],
    },
    () => {
      expect(toWorkload(buildDraft("2", "", "")).concurrentTimeSharePercent).toBeNull();
    },
  );
});
