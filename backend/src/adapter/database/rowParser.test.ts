import { describe, expect } from "vitest";
import { defineCase } from "../../test/defineCase";
import { parseFlag } from "./rowParser";

describe("[本体:事業内容入力:事業概要]形態を選ぶかの変換", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [{ When: ["保存された形態を選ぶかの値 1 を変換する"], Then: "形態を選ぶ扱いになる" }],
    },
    () => {
      expect(parseFlag(1)).toBe(true);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [{ When: ["保存された形態を選ぶかの値 0 を変換する"], Then: "形態を選ばない扱いになる" }],
    },
    () => {
      expect(parseFlag(0)).toBe(false);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["境界値"],
      steps: [
        {
          When: ["保存された形態を選ぶかの値 -1 を変換する"],
          Then: "保存された値が0でも1でもないことを示すエラーになる",
        },
      ],
    },
    () => {
      expect(() => parseFlag(-1)).toThrow(new Error("0と1以外の真偽値: -1"));
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["境界値"],
      steps: [
        {
          When: ["保存された形態を選ぶかの値 2 を変換する"],
          Then: "保存された値が0でも1でもないことを示すエラーになる",
        },
      ],
    },
    () => {
      expect(() => parseFlag(2)).toThrow(new Error("0と1以外の真偽値: 2"));
    },
  );
});
