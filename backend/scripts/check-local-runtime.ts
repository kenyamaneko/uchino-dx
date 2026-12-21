import path from "node:path";
import { getPlatformProxy } from "wrangler";
import { logError } from "../src/utils/logger";

const configPath = path.resolve(import.meta.dirname, "../wrangler.jsonc");

try {
  // 確認のためのファイルを残さないように、D1 の内容をディスクに保存しない。
  const proxy = await getPlatformProxy<Env>({ configPath, environment: "dev", persist: false });
  try {
    await proxy.env.DB.prepare("SELECT 1").run();
  } finally {
    await proxy.dispose();
  }
} catch (error) {
  logError("ローカルの Workers の実行環境と D1 を用意できないため、テストを始めない", {}, error);
  process.exitCode = 1;
}
