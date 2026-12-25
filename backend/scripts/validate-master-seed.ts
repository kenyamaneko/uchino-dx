import { parseArgs } from "node:util";
import { logError } from "../src/utils/logger";
import { createMasterDatabase, loadMasterSeed, MASTER_SEED_FILE_OPTION } from "./masterSeed/database";
import { validateMasterSeed } from "./masterSeed/validation";

function validateSpecifiedMasterSeed(): void {
  const { values } = parseArgs({ options: { [MASTER_SEED_FILE_OPTION]: { type: "string" } }, strict: true });
  const database = createMasterDatabase();
  loadMasterSeed(database, values[MASTER_SEED_FILE_OPTION]);

  const { failures, counts } = validateMasterSeed(database);
  if (failures.length > 0) {
    for (const failure of failures) console.error(JSON.stringify({ message: "バリデーションに失敗しました", failure }));
    process.exit(1);
  }
  console.log(JSON.stringify({ message: "診断マスターのバリデーションに成功しました", counts }));
}

try {
  validateSpecifiedMasterSeed();
} catch (error) {
  logError("診断マスターのバリデーションを実行できませんでした", {}, error);
  process.exit(1);
}
