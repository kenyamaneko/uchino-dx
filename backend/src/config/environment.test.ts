import { describe, expect } from "vitest";
import { defineCase } from "../test/defineCase";
import { loadAiGatewaySettings, loadDailyAiOperationLimitSettings, loadIpHashKey } from "./environment";

const validLimits = { DAILY_AI_OPERATION_LIMIT_TOTAL: "1000", DAILY_AI_OPERATION_LIMIT_PER_CLIENT: "20" };
const validGateway = {
  AI_GATEWAY_BASE_URL: "https://gateway.test/anthropic",
  ANTHROPIC_API_KEY: "test-api-key",
  AI_GATEWAY_TOKEN: "test-gateway-token",
};

describe("[運用:環境設定]AI を呼ぶ操作の回数の上限の読み込み", () => {
  const LOAD_LIMITS = "利用上限を、環境変数から読み込む";

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "全体の利用上限が『1000』に設定されているとき",
          When: [LOAD_LIMITS],
          Then: "全体の利用上限は 1000 回になる",
        },
      ],
    },
    () => {
      expect(loadDailyAiOperationLimitSettings(validLimits).total).toBe(1000);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "接続元ごとの利用上限が『20』に設定されているとき",
          When: [LOAD_LIMITS],
          Then: "接続元ごとの利用上限は 20 回になる",
        },
      ],
    },
    () => {
      expect(loadDailyAiOperationLimitSettings(validLimits).perClient).toBe(20);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: "全体の利用上限が設定されていないとき",
          When: [LOAD_LIMITS],
          Then: "環境変数『DAILY_AI_OPERATION_LIMIT_TOTAL』が設定されていないことを示すエラーになる",
        },
      ],
    },
    () => {
      expect(() => loadDailyAiOperationLimitSettings({ DAILY_AI_OPERATION_LIMIT_PER_CLIENT: "20" })).toThrow(
        "環境変数が設定されていない: DAILY_AI_OPERATION_LIMIT_TOTAL",
      );
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["境界値"],
      steps: [
        {
          Given: "接続元ごとの利用上限が『0』に設定されているとき",
          When: [LOAD_LIMITS],
          Then: "環境変数『DAILY_AI_OPERATION_LIMIT_PER_CLIENT』が 1 以上の整数ではないことを示すエラーになる",
        },
      ],
    },
    () => {
      expect(() =>
        loadDailyAiOperationLimitSettings({ ...validLimits, DAILY_AI_OPERATION_LIMIT_PER_CLIENT: "0" }),
      ).toThrow("環境変数が1以上の整数ではない: DAILY_AI_OPERATION_LIMIT_PER_CLIENT");
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          Given: "全体の利用上限が『1』に設定されているとき",
          When: [LOAD_LIMITS],
          Then: "全体の利用上限は 1 回になる",
        },
      ],
    },
    () => {
      expect(loadDailyAiOperationLimitSettings({ ...validLimits, DAILY_AI_OPERATION_LIMIT_TOTAL: "1" }).total).toBe(1);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["同値分割"],
      steps: [
        {
          Given: "全体の利用上限が『10.5』に設定されているとき",
          When: [LOAD_LIMITS],
          Then: "環境変数『DAILY_AI_OPERATION_LIMIT_TOTAL』が 1 以上の整数ではないことを示すエラーになる",
        },
      ],
    },
    () => {
      expect(() =>
        loadDailyAiOperationLimitSettings({ ...validLimits, DAILY_AI_OPERATION_LIMIT_TOTAL: "10.5" }),
      ).toThrow("環境変数が1以上の整数ではない: DAILY_AI_OPERATION_LIMIT_TOTAL");
    },
  );
});

describe("[運用:環境設定]AI Gateway の設定の読み込み", () => {
  const LOAD_GATEWAY = "AI Gateway の設定を、環境変数から読み込む";
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: "ゲートウェイのトークンが空白だけのとき",
          When: [LOAD_GATEWAY],
          Then: "環境変数『AI_GATEWAY_TOKEN』が設定されていないことを示すエラーになる",
        },
      ],
    },
    () => {
      expect(() => loadAiGatewaySettings({ ...validGateway, AI_GATEWAY_TOKEN: " " })).toThrow(
        "環境変数が設定されていない: AI_GATEWAY_TOKEN",
      );
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "AI Gateway の URL が『https://gateway.test/anthropic』に設定されているとき",
          When: [LOAD_GATEWAY],
          Then: "URL は『https://gateway.test/anthropic』になる",
        },
      ],
    },
    () => {
      expect(loadAiGatewaySettings(validGateway).baseUrl).toBe("https://gateway.test/anthropic");
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "API キーが『test-api-key』に設定されているとき",
          When: [LOAD_GATEWAY],
          Then: "API キーは『test-api-key』になる",
        },
      ],
    },
    () => {
      expect(loadAiGatewaySettings(validGateway).anthropicApiKey).toBe("test-api-key");
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "ゲートウェイのトークンが『test-gateway-token』に設定されているとき",
          When: [LOAD_GATEWAY],
          Then: "ゲートウェイのトークンは『test-gateway-token』になる",
        },
      ],
    },
    () => {
      expect(loadAiGatewaySettings(validGateway).gatewayToken).toBe("test-gateway-token");
    },
  );
});

describe("[運用:環境設定]接続元のハッシュの鍵の読み込み", () => {
  const LOAD_KEY = "接続元のハッシュの鍵を、環境変数から読み込む";

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "異常系",
      観点: ["件数・有無"],
      steps: [
        {
          Given: "鍵が設定されていないとき",
          When: [LOAD_KEY],
          Then: "環境変数『IP_HASH_KEY』が設定されていないことを示すエラーになる",
        },
      ],
    },
    () => {
      expect(() => loadIpHashKey({})).toThrow("環境変数が設定されていない: IP_HASH_KEY");
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          Given: "鍵が『test-hash-key』に設定されているとき",
          When: [LOAD_KEY],
          Then: "鍵は『test-hash-key』になる",
        },
      ],
    },
    () => {
      expect(loadIpHashKey({ IP_HASH_KEY: "test-hash-key" })).toBe("test-hash-key");
    },
  );
});
