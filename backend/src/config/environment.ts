/** 環境変数・シークレットのうち、この設定の読み込みに使うもの。 */
export type EnvironmentVariables = {
  readonly ANTHROPIC_API_KEY: string;
  readonly AI_GATEWAY_BASE_URL: string;
  readonly AI_GATEWAY_TOKEN: string;
  readonly IP_HASH_KEY: string;
  readonly DAILY_AI_OPERATION_LIMIT_TOTAL: string;
  readonly DAILY_AI_OPERATION_LIMIT_PER_CLIENT: string;
};

function requireValue(
  env: Partial<Record<keyof EnvironmentVariables, string>>,
  name: keyof EnvironmentVariables,
): string {
  const value = env[name];
  if (value === undefined || value.trim() === "") throw new Error(`環境変数が設定されていない: ${name}`);
  return value;
}

function requirePositiveInteger(
  env: Partial<Record<keyof EnvironmentVariables, string>>,
  name: keyof EnvironmentVariables,
): number {
  const text = requireValue(env, name);
  if (!/^[1-9][0-9]*$/.test(text)) throw new Error(`環境変数が1以上の整数ではない: ${name}`);
  return Number(text);
}

/** AI Gateway と Claude API の設定を読み込む。設定が無いときはエラーにする。 */
export function loadAiGatewaySettings(env: Partial<Record<keyof EnvironmentVariables, string>>) {
  return {
    baseUrl: requireValue(env, "AI_GATEWAY_BASE_URL"),
    anthropicApiKey: requireValue(env, "ANTHROPIC_API_KEY"),
    gatewayToken: requireValue(env, "AI_GATEWAY_TOKEN"),
  };
}

/** 1日あたりの、AI を呼ぶ操作の回数の上限を読み込む。設定が無い、または1以上の整数でないときはエラーにする。 */
export function loadDailyAiOperationLimitSettings(env: Partial<Record<keyof EnvironmentVariables, string>>) {
  return {
    total: requirePositiveInteger(env, "DAILY_AI_OPERATION_LIMIT_TOTAL"),
    perClient: requirePositiveInteger(env, "DAILY_AI_OPERATION_LIMIT_PER_CLIENT"),
  };
}

/** 接続元のアドレスをハッシュにするための鍵を読み込む。設定が無いときはエラーにする。 */
export function loadIpHashKey(env: Partial<Record<keyof EnvironmentVariables, string>>): string {
  return requireValue(env, "IP_HASH_KEY");
}
