import { createMasterDatabase, loadMasterSeed } from "./masterSeed/database";
import { validateMasterSeed } from "./masterSeed/validation";

const database = createMasterDatabase();
loadMasterSeed(database);

const { failures, counts } = validateMasterSeed(database);
if (failures.length > 0) {
  for (const failure of failures) console.error(JSON.stringify({ message: "バリデーションに失敗しました", failure }));
  process.exit(1);
}
console.log(JSON.stringify({ message: "診断マスターのバリデーションに成功しました", counts }));
