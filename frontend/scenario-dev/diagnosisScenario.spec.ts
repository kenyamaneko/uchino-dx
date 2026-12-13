import { test } from "@playwright/test";
import { defineHomeToDiagnosisResultCase } from "../scenario/homeToDiagnosisResultCase";

test.describe("[シナリオ:診断結果を得る:通常の動線]ホーム画面から診断結果画面", () => {
  defineHomeToDiagnosisResultCase();
});
