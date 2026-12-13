export const DEV_BASE_URL_KEY = "DEV_BASE_URL";

/**
 * dev 環境の Worker の公開 URL を、環境変数から読む。
 * 未設定・URL でない・https でないときは、実環境以外 (ローカルのフェイクなど) に向けて実行しないよう、その場で失敗させる。
 */
export function readDevBaseUrl(): string {
  const value = process.env[DEV_BASE_URL_KEY];
  if (value === undefined || value.trim() === "") {
    throw new Error(
      `環境変数 ${DEV_BASE_URL_KEY} が未設定です。dev 環境の Worker の公開 URL (https で始まるもの) を渡してください。CI では、GitHub の環境 dev の変数 ${DEV_BASE_URL_KEY} から渡します`,
    );
  }
  const url = URL.canParse(value.trim()) ? new URL(value.trim()) : undefined;
  if (url === undefined || url.protocol !== "https:") {
    throw new Error(`環境変数 ${DEV_BASE_URL_KEY} は、https で始まる URL にしてください`);
  }
  return url.origin;
}
