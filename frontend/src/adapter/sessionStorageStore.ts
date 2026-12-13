import { type GeneratedQuestion, NO_PROPOSAL_REASONS } from "@uchino-dx/api-contract";
import { z } from "zod";
import { SESSION_STORAGE_KEY, SESSION_STORAGE_VERSION } from "../constants/storage";
import { INPUT_STEPS } from "../domain/draft";
import type { SessionStore, StoredSession } from "../port/sessionStore";

const systemizationSchema = z.object({
  paperAndVerbalPercent: z.number(),
  spreadsheetPercent: z.number(),
  systemPercent: z.number(),
  usesDataAnalysis: z.boolean(),
  usesDataLinkage: z.boolean(),
});

const systemizationResultSchema = z.object({
  score: z.number(),
  systemPercent: z.number(),
  usesDataAnalysis: z.boolean(),
  usesDataLinkage: z.boolean(),
});

const taskAnswerSchema = z.object({
  issue: z.object({ status: z.enum(["unanswered", "yes", "no"]), detail: z.string() }),
  workload: z.object({ dedicated: z.string(), concurrent: z.string(), concurrentTimeShare: z.string() }),
  systemization: systemizationSchema,
});

const questionSchema: z.ZodType<GeneratedQuestion> = z.object({
  processId: z.string(),
  strength: z.string(),
  question: z.string(),
  answerExample: z.string(),
});

const draftSchema = z.object({
  step: z.union([
    z.literal(INPUT_STEPS.businessOverview),
    z.literal(INPUT_STEPS.businessDivision),
    z.literal(INPUT_STEPS.indirectDepartment),
  ]),
  industryId: z.string(),
  businessId: z.string(),
  strengths: z.array(z.string()),
  selectedFormIds: z.array(z.string()),
  selectedProcessIds: z.array(z.string()),
  currentProcessId: z.string(),
  questions: z.array(questionSchema),
  strengthAnswers: z.record(z.string(), z.object({ mode: z.enum(["text", "unknown"]), text: z.string() })),
  processAnswers: z.record(z.string(), taskAnswerSchema),
  selectedIndirectTaskIds: z.array(z.string()),
  indirectTaskAnswers: z.record(z.string(), taskAnswerSchema),
});

const laborSavingResultFields = {
  fullTimeEquivalent: z.number().nullable(),
  notIntroducedFullTimeEquivalent: z.number().nullable(),
  systemization: systemizationResultSchema,
  isProposalTarget: z.boolean(),
};

const candidateProductSchema = z.object({
  productId: z.string(),
  name: z.string(),
  referenceUrl: z.string(),
  fit: z.enum(["fits", "partially_fits"]),
  capabilities: z.string(),
  requiredSetup: z.string(),
  missingRequirements: z.array(z.string()),
  confirmations: z.array(z.string()),
  evidenceUrls: z.array(z.string()),
});

const proposalTargetSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("process"), processId: z.string(), name: z.string() }),
  z.object({ type: z.literal("indirect_task"), indirectTaskId: z.string(), name: z.string() }),
]);

const proposalSchema = z.object({
  kind: z.enum(["offenseInvestment", "defenseInvestment"]),
  target: proposalTargetSchema,
  summary: z.string(),
  whatToDo: z.string(),
  reason: z.string(),
  benefit: z.string(),
  implementationMethod: z.string(),
  problemSummary: z.string().nullable(),
  candidateProducts: z.array(candidateProductSchema),
  productConfirmation: z.string(),
});

const responseSchema = z.object({
  valueCreationResults: z.array(
    z.object({
      processId: z.string(),
      coreness: z.number(),
      systemization: systemizationResultSchema,
      isProposalTarget: z.boolean(),
    }),
  ),
  laborSavingResults: z.array(z.object({ processId: z.string(), ...laborSavingResultFields })),
  indirectTaskResults: z.array(z.object({ indirectTaskId: z.string(), ...laborSavingResultFields })),
  proposals: z.array(proposalSchema),
  noProposalReasons: z.array(z.enum(NO_PROPOSAL_REASONS)),
  utilizationIdeas: z.array(
    z.object({
      productId: z.string(),
      productName: z.string(),
      processId: z.string(),
      processName: z.string(),
      idea: z.string(),
      confirmations: z.array(z.string()),
    }),
  ),
  hasExcludedCandidatesOrIdeas: z.boolean(),
});

const diagnosisSchema = z.object({
  response: responseSchema,
  links: z.array(z.object({ fromProcessId: z.string(), toProcessId: z.string() })).nullable(),
  context: z.object({
    businessName: z.string(),
    processes: z.array(
      z.object({ id: z.string(), name: z.string(), diagnosisType: z.enum(["value_creation", "labor_saving"]) }),
    ),
    indirectTasks: z.array(z.object({ id: z.string(), name: z.string() })),
  }),
});

const storedSchema = z.object({
  version: z.literal(SESSION_STORAGE_VERSION),
  draft: draftSchema.nullable(),
  diagnosis: diagnosisSchema.nullable(),
});

function parseStoredSession(raw: string): StoredSession {
  const { draft, diagnosis } = storedSchema.parse(JSON.parse(raw));
  return { draft, diagnosis };
}

/** ブラウザのセッションストレージに、診断の入力と結果を保持する。タブを閉じると消える。 */
export function createSessionStorageStore(getStorage: () => Storage): SessionStore {
  function clear(): void {
    getStorage().removeItem(SESSION_STORAGE_KEY);
  }

  return {
    load() {
      let raw: string | null;
      try {
        raw = getStorage().getItem(SESSION_STORAGE_KEY);
      } catch (error) {
        console.warn("セッションストレージを読めない", { error });
        return { status: "unavailable" };
      }
      if (raw === null) return { status: "empty" };
      try {
        return { status: "restored", session: parseStoredSession(raw) };
      } catch (error) {
        console.warn("保存した診断の内容を読み込めない。破棄する", { key: SESSION_STORAGE_KEY, error });
      }
      try {
        clear();
      } catch (error) {
        console.warn("読み込めない保存内容を消去できない", { key: SESSION_STORAGE_KEY, error });
        return { status: "unavailable" };
      }
      return { status: "unreadable" };
    },
    save(session) {
      getStorage().setItem(
        SESSION_STORAGE_KEY,
        JSON.stringify({ version: SESSION_STORAGE_VERSION, draft: session.draft, diagnosis: session.diagnosis }),
      );
    },
    clear,
  };
}
