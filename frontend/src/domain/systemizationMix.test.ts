import type { Systemization } from "@uchino-dx/api-contract";
import { describe, expect } from "vitest";
import { defineCase } from "../test/defineCase";
import {
  canChooseSystemUsage,
  createInitialSystemization,
  moveBoundary,
  setShare,
  setSystemUsage,
} from "./systemizationMix";

function buildSystemization(paper: number, spreadsheet: number, system: number, usage = false): Systemization {
  return {
    paperAndVerbalPercent: paper,
    spreadsheetPercent: spreadsheet,
    systemPercent: system,
    usesDataAnalysis: usage,
    usesDataLinkage: usage,
  };
}

const PAPER_ALL = "紙・口頭が100%、Excel・スプレッドシートが0%、システムが0%のとき";

describe("[本体:事業内容入力:事業部門]システム化状況の割合", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: ["システム化状況の入力欄を初めて開く"],
          Then: "紙・口頭が100%、Excel・スプレッドシートが0%、システムが0%になる",
        },
      ],
    },
    () => {
      expect(createInitialSystemization()).toEqual(buildSystemization(100, 0, 0));
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: PAPER_ALL,
          When: ["紙・口頭とExcel・スプレッドシートの境界のつまみを30%に動かす"],
          Then: "紙・口頭が30%、Excel・スプレッドシートが70%、システムが0%になる",
        },
      ],
    },
    () => {
      expect(moveBoundary(buildSystemization(100, 0, 0), 0, 30)).toEqual(buildSystemization(30, 70, 0));
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          Given: "紙・口頭が60%、Excel・スプレッドシートが20%、システムが20%のとき",
          When: ["紙・口頭とExcel・スプレッドシートの境界のつまみを80%に動かす"],
          Then: "紙・口頭が80%、Excel・スプレッドシートが0%、システムが20%になる",
        },
      ],
    },
    () => {
      expect(moveBoundary(buildSystemization(60, 20, 20), 0, 80)).toEqual(buildSystemization(80, 0, 20));
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          Given: "紙・口頭が60%、Excel・スプレッドシートが20%、システムが20%のとき",
          When: ["紙・口頭とExcel・スプレッドシートの境界のつまみを85%に動かす"],
          Then: "紙・口頭が80%、Excel・スプレッドシートが0%、システムが20%になる",
        },
      ],
    },
    () => {
      expect(moveBoundary(buildSystemization(60, 20, 20), 0, 85)).toEqual(buildSystemization(80, 0, 20));
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: PAPER_ALL,
          When: ["システムの数値欄に60%を入力する"],
          Then: "紙・口頭が40%、Excel・スプレッドシートが0%、システムが60%になる",
        },
      ],
    },
    () => {
      expect(setShare(buildSystemization(100, 0, 0), "system", 60)).toEqual(buildSystemization(40, 0, 60));
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          Given: PAPER_ALL,
          When: ["Excel・スプレッドシートの数値欄に34%を入力する"],
          Then: "紙・口頭が70%、Excel・スプレッドシートが30%、システムが0%になる",
        },
      ],
    },
    () => {
      expect(setShare(buildSystemization(100, 0, 0), "spreadsheet", 34)).toEqual(buildSystemization(70, 30, 0));
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          Given: PAPER_ALL,
          When: ["Excel・スプレッドシートの数値欄に35%を入力する"],
          Then: "紙・口頭が60%、Excel・スプレッドシートが40%、システムが0%になる",
        },
      ],
    },
    () => {
      expect(setShare(buildSystemization(100, 0, 0), "spreadsheet", 35)).toEqual(buildSystemization(60, 40, 0));
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["エッジケース"],
      steps: [
        {
          Given: PAPER_ALL,
          When: ["システムの数値欄に130%を入力する"],
          Then: "紙・口頭が0%、Excel・スプレッドシートが0%、システムが100%になる",
        },
      ],
    },
    () => {
      expect(setShare(buildSystemization(100, 0, 0), "system", 130)).toEqual(buildSystemization(0, 0, 100));
    },
  );
});

describe("[本体:事業内容入力:事業部門]データ分析とデータ連携のチェック", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "システムが100%で、データ分析にチェックしているとき",
          When: ["システムの数値欄に0%を入力する"],
          Then: "データ分析のチェックが外れる",
        },
      ],
    },
    () => {
      expect(setShare(buildSystemization(0, 0, 100, true), "system", 0).usesDataAnalysis).toBe(false);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "システムが100%で、データ連携にチェックしているとき",
          When: ["システムの数値欄に0%を入力する"],
          Then: "データ連携のチェックが外れる",
        },
      ],
    },
    () => {
      expect(setShare(buildSystemization(0, 0, 100, true), "system", 0).usesDataLinkage).toBe(false);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      steps: [
        {
          Given: "システムが0%のとき",
          When: ["データ分析のチェックを入れる"],
          Then: "データ分析にチェックは入らない",
        },
      ],
    },
    () => {
      expect(setSystemUsage(createInitialSystemization(), "usesDataAnalysis", true).usesDataAnalysis).toBe(false);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      steps: [
        {
          Given: "システムが0%のとき",
          When: ["データ分析のチェックを入れる"],
          Then: "データ分析とデータ連携のチェックは選べない状態のままになる",
        },
      ],
    },
    () => {
      const result = setSystemUsage(createInitialSystemization(), "usesDataAnalysis", true);
      expect(canChooseSystemUsage(result)).toBe(false);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "システムが10%のとき",
          When: ["データ連携のチェックを入れる"],
          Then: "データ連携にチェックが入る",
        },
      ],
    },
    () => {
      const result = setSystemUsage(buildSystemization(90, 0, 10), "usesDataLinkage", true);
      expect(result.usesDataLinkage).toBe(true);
    },
  );
});
