import {
  type DiagnoseRequest,
  FREE_TEXT_MAX_LENGTH,
  type GenerateQuestionsRequest,
  PERCENT_TOTAL,
  type ReadProcessLinksRequest,
  STRENGTH_MAX_COUNT,
  STRENGTH_MIN_COUNT,
  SYSTEM_PERCENT_STEP,
} from "@uchino-dx/api-contract";
import { z } from "zod";

z.config(z.locales.ja());

const FREE_TEXT_TOO_LONG_MESSAGE = `${FREE_TEXT_MAX_LENGTH}文字以内で入力してください`;
const STRENGTH_REQUIRED_MESSAGE = "お客様が自社を選ぶ理由を具体的に入力してください";

const id = z.string().min(1);
const freeText = z.string().max(FREE_TEXT_MAX_LENGTH, FREE_TEXT_TOO_LONG_MESSAGE);
const nonBlankFreeText = freeText.refine((text) => text.trim() !== "", "入力してください");

const strengths = z
  .array(nonBlankFreeText)
  .min(STRENGTH_MIN_COUNT, STRENGTH_REQUIRED_MESSAGE)
  .max(STRENGTH_MAX_COUNT, `お客様が自社を選ぶ理由は${STRENGTH_MAX_COUNT}つまでです`);

const answer = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("text"), text: nonBlankFreeText }),
  z.object({ kind: z.literal("unknown") }),
]);

const strengthAnswer = z.object({ strength: nonBlankFreeText, question: z.string().min(1), answer });

const issue = z.discriminatedUnion("hasIssue", [
  z.object({ hasIssue: z.literal(false) }),
  z.object({ hasIssue: z.literal(true), detail: freeText }),
]);

const headcount = z.number().int().min(0).nullable();

const workload = z.object({
  dedicatedCount: headcount,
  concurrentCount: headcount,
  concurrentTimeSharePercent: z.number().int().min(0).max(PERCENT_TOTAL).nullable(),
});

const percent = z
  .number()
  .int()
  .min(0)
  .max(PERCENT_TOTAL)
  .refine((value) => value % SYSTEM_PERCENT_STEP === 0, `${SYSTEM_PERCENT_STEP}%刻みで入力してください`);

const systemization = z
  .object({
    paperAndVerbalPercent: percent,
    spreadsheetPercent: percent,
    systemPercent: percent,
    usesDataAnalysis: z.boolean(),
    usesDataLinkage: z.boolean(),
  })
  .superRefine((value, context) => {
    if (value.paperAndVerbalPercent + value.spreadsheetPercent + value.systemPercent !== PERCENT_TOTAL) {
      context.addIssue({ code: "custom", message: `3つの割合の合計を${PERCENT_TOTAL}%にしてください` });
    }
    if (value.systemPercent === 0 && (value.usesDataAnalysis || value.usesDataLinkage)) {
      context.addIssue({ code: "custom", message: "システムの割合が0%のときは、システムの活用を選べません" });
    }
  });

/** 質問生成のリクエスト本文のスキーマ。 */
export const generateQuestionsRequestSchema = z.object({
  businessId: id,
  strengths,
  processIds: z.array(id).min(1, "質問を作るプロセスを1つ以上選んでください"),
}) satisfies z.ZodType<GenerateQuestionsRequest>;

/** プロセスのつながりの読み取りのリクエスト本文のスキーマ。 */
export const readProcessLinksRequestSchema = z.object({
  businessId: id,
  valueCreationProcesses: z.array(z.object({ processId: id, answers: z.array(strengthAnswer), systemization })),
  laborSavingProcesses: z.array(z.object({ processId: id, systemization })),
}) satisfies z.ZodType<ReadProcessLinksRequest>;

/** 診断送信のリクエスト本文のスキーマ。 */
export const diagnoseRequestSchema = z.object({
  businessId: id,
  selectedFormIds: z.array(id),
  strengths,
  valueCreationProcesses: z.array(z.object({ processId: id, answers: z.array(strengthAnswer).min(1), systemization })),
  laborSavingProcesses: z.array(z.object({ processId: id, issue, workload, systemization })),
  indirectTasks: z.array(z.object({ indirectTaskId: id, issue, workload, systemization })),
}) satisfies z.ZodType<DiagnoseRequest>;
