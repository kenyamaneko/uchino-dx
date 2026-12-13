import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const FINGERPRINT_FILE_NAME = "source-fingerprint.txt";

function listFiles(target: string): string[] {
  if (!statSync(target).isDirectory()) return [target];
  return readdirSync(target).flatMap((name) => listFiles(path.join(target, name)));
}

/** 元にするファイル・フォルダの、パスと内容から指紋を作る。フォルダは、中のファイルをすべて含める。 */
export function computeSourceFingerprint(sources: readonly string[]): string {
  const hash = createHash("sha256");
  for (const file of sources.flatMap(listFiles).sort()) {
    hash.update(`${file}\0`);
    hash.update(readFileSync(file));
    hash.update("\0");
  }
  return hash.digest("hex");
}

/**
 * 元のファイルの内容が前回の準備と同じなら、準備した状態をそのまま使う。
 * 内容が変わったとき、状態が無いとき、前回の準備が途中で終わったときは、状態を消して作り直す。
 * @param stateDirectory 状態を置くフォルダ。指紋もここに置く。
 * @param build 空のフォルダに状態を作る処理。
 */
export function prepareState(stateDirectory: string, sources: readonly string[], build: () => void): void {
  const fingerprint = computeSourceFingerprint(sources);
  const fingerprintPath = path.join(stateDirectory, FINGERPRINT_FILE_NAME);
  const isUpToDate = existsSync(fingerprintPath) && readFileSync(fingerprintPath, "utf8") === fingerprint;
  if (isUpToDate) return;
  rmSync(stateDirectory, { recursive: true, force: true });
  mkdirSync(stateDirectory, { recursive: true });
  build();
  writeFileSync(fingerprintPath, fingerprint);
}
