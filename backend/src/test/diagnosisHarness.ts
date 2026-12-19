import type { Business, BusinessForm, BusinessModel, Industry } from "../domain/businessChoices";
import type { DiagnosisAnswers } from "../domain/diagnosisAnswers";
import type { DiagnosisInput } from "../domain/diagnosisInput";
import type { IndirectTask } from "../domain/indirectTask";
import { type ConsumeAiOperation, createConsumeAiOperation } from "../usecase/aiOperationLimiter";
import { createDiagnose } from "../usecase/diagnose";
import { createGenerateQuestions } from "../usecase/generateQuestions";
import { createGetDailyLimitStatus } from "../usecase/getDailyLimitStatus";
import { createReadProcessLinks } from "../usecase/readProcessLinks";
import { createSystemizationWithSystemPercent, createWorkload } from "./answerFixtures";
import {
  FakeConsumeAiOperation,
  FakeCorenessScorer,
  FakeIndirectTaskAnalyzer,
  FakeInvestmentProposer,
  FakeProcessLinkReader,
  FakeQuestionGenerator,
  FixedClock,
  InMemoryAiUsageCounter,
} from "./fakeAi";
import {
  FakeBusinessChoicesReader,
  FakeBusinessProductReader,
  FakeDiagnosisInputReader,
  FakeIndirectProductReader,
  FakeIndirectTaskReader,
} from "./fakeReaders";
import { businessProduct, indirectProduct } from "./proposalFixtures";
import { createTestId } from "./testId";

export const MASTER_IDS = {
  industry: createTestId(1),
  businessModel: createTestId(2),
  storeForm: createTestId(3),
  ecForm: createTestId(4),
  business: createTestId(5),
  stage: createTestId(6),
  serviceProcess: createTestId(11),
  packingProcess: createTestId(12),
  ecOnlyProcess: createTestId(13),
  accountingProcess: createTestId(14),
  shippingProcess: createTestId(15),
  expenseTask: createTestId(21),
  recruitTask: createTestId(22),
  unknownBusiness: createTestId(99),
} as const;

const industries: Industry[] = [{ id: MASTER_IDS.industry, code: "I", name: "卸売業、小売業" }];
const businessModels: BusinessModel[] = [{ id: MASTER_IDS.businessModel, name: "モノ仕入販売型" }];
const businessForms: BusinessForm[] = [
  { id: MASTER_IDS.storeForm, formGroup: "sales", name: "店舗" },
  { id: MASTER_IDS.ecForm, formGroup: "sales", name: "独自EC" },
];
const businesses: Business[] = [
  {
    id: MASTER_IDS.business,
    name: "小売店",
    industryId: MASTER_IDS.industry,
    businessModelId: MASTER_IDS.businessModel,
    hasSalesForm: true,
    hasContractForm: false,
  },
];
const diagnosisInput: DiagnosisInput = {
  stages: [{ id: MASTER_IDS.stage, number: 8, name: "提供" }],
  processes: [
    {
      id: MASTER_IDS.serviceProcess,
      stageId: MASTER_IDS.stage,
      name: "接客する",
      diagnosisType: "value_creation",
      businessFormIds: [MASTER_IDS.storeForm],
    },
    {
      id: MASTER_IDS.packingProcess,
      stageId: MASTER_IDS.stage,
      name: "梱包する",
      diagnosisType: "value_creation",
      businessFormIds: [],
    },
    {
      id: MASTER_IDS.ecOnlyProcess,
      stageId: MASTER_IDS.stage,
      name: "ECサイトを更新する",
      diagnosisType: "value_creation",
      businessFormIds: [MASTER_IDS.ecForm],
    },
    {
      id: MASTER_IDS.accountingProcess,
      stageId: MASTER_IDS.stage,
      name: "経理処理をする",
      diagnosisType: "labor_saving",
      businessFormIds: [],
    },
    {
      id: MASTER_IDS.shippingProcess,
      stageId: MASTER_IDS.stage,
      name: "出荷伝票を作る",
      diagnosisType: "labor_saving",
      businessFormIds: [],
    },
  ],
};
const indirectTasks: IndirectTask[] = [
  {
    id: MASTER_IDS.expenseTask,
    category: "お金",
    name: "経費精算",
    checkContent: "立替の申請、承認",
    adoptionEaseRank: 2,
  },
  { id: MASTER_IDS.recruitTask, category: "人", name: "採用", checkContent: "応募受付、選考", adoptionEaseRank: 1 },
];

export const FIXED_NOW = new Date("2026-12-11T10:00:00.000Z");

export const TEST_DAILY_LIMITS = { total: 5, perClient: 2 } as const;

function createHarness(consumeAiOperation: ConsumeAiOperation) {
  const choicesReader = new FakeBusinessChoicesReader({ industries, businessModels, businessForms, businesses });
  const diagnosisInputReader = new FakeDiagnosisInputReader(new Map([[MASTER_IDS.business, diagnosisInput]]));
  const questionGenerator = new FakeQuestionGenerator();
  const corenessScorer = new FakeCorenessScorer();
  const processLinkReader = new FakeProcessLinkReader();
  const indirectTaskAnalyzer = new FakeIndirectTaskAnalyzer();
  const investmentProposer = new FakeInvestmentProposer();
  const indirectTaskReader = new FakeIndirectTaskReader(indirectTasks);
  return {
    choicesReader,
    diagnosisInputReader,
    questionGenerator,
    corenessScorer,
    processLinkReader,
    indirectTaskAnalyzer,
    investmentProposer,
    generateQuestions: createGenerateQuestions({
      businessChoicesReader: choicesReader,
      diagnosisInputReader,
      questionGenerator,
      consumeAiOperation,
    }),
    readProcessLinks: createReadProcessLinks({
      businessChoicesReader: choicesReader,
      diagnosisInputReader,
      processLinkReader,
      consumeAiOperation,
    }),
    diagnose: createDiagnose({
      businessChoicesReader: choicesReader,
      diagnosisInputReader,
      indirectTaskReader,
      businessProductReader: new FakeBusinessProductReader([businessProduct]),
      indirectProductReader: new FakeIndirectProductReader([{ ...indirectProduct }]),
      corenessScorer,
      indirectTaskAnalyzer,
      investmentProposer,
      consumeAiOperation,
    }),
  };
}

/** 診断のテストで使う、診断マスターと、AI・上限の確認の代わりと、組み立てた操作。 */
export function createDiagnosisHarness() {
  const consumeAiOperation = new FakeConsumeAiOperation();
  return { ...createHarness(consumeAiOperation.consume), consumeAiOperation };
}

/** 診断のテストで使う、診断マスターと、AI・カウンタの代わりと、実物の上限の確認で組み立てた操作。 */
export function createLimitedDiagnosisHarness() {
  const clock = { current: new FixedClock(FIXED_NOW) };
  const usageCounter = new InMemoryAiUsageCounter();
  const currentClock = { getCurrentTime: () => clock.current.getCurrentTime() };
  const consumeAiOperation = createConsumeAiOperation({
    usageCounter,
    clock: currentClock,
    dailyLimits: TEST_DAILY_LIMITS,
  });
  const getDailyLimitStatus = createGetDailyLimitStatus({
    usageLimitChecker: usageCounter,
    clock: currentClock,
    dailyLimits: TEST_DAILY_LIMITS,
  });
  return { ...createHarness(consumeAiOperation), clock, getDailyLimitStatus };
}

/** 回答したプロセスが少ない、基本の診断の送信内容。攻め・守りの対象にならない回答で始める。 */
export function createDiagnosisAnswers(overrides: Partial<DiagnosisAnswers> = {}): DiagnosisAnswers {
  return {
    businessId: MASTER_IDS.business,
    selectedFormIds: [MASTER_IDS.storeForm],
    strengths: ["対応が早い"],
    valueCreationProcesses: [],
    laborSavingProcesses: [],
    indirectTasks: [],
    ...overrides,
  };
}

/** テキストで答えた、価値創出のプロセスの回答。 */
export function createValueCreationAnswer(processId: string, systemPercent = 0, kind: "text" | "unknown" = "text") {
  return {
    processId,
    answers: [
      {
        strength: "対応が早い",
        question: "質問",
        answer: kind === "text" ? ({ kind, text: "毎朝確認する" } as const) : ({ kind } as const),
      },
    ],
    systemization: createSystemizationWithSystemPercent(systemPercent),
  };
}

function createLaborFields(dedicatedCount: number | undefined, systemPercent: number, hasIssue: boolean) {
  return {
    issue: hasIssue ? ({ hasIssue: true, detail: "手作業が多い" } as const) : ({ hasIssue: false } as const),
    workload: createWorkload({ dedicatedCount }),
    systemization: createSystemizationWithSystemPercent(systemPercent),
  };
}

/** 専任 N 人の、省力化の固有プロセスの回答。困りごとは既定であり。 */
export function createLaborSavingAnswer(
  processId: string,
  dedicatedCount: number | undefined,
  systemPercent = 0,
  hasIssue = true,
) {
  return { processId, ...createLaborFields(dedicatedCount, systemPercent, hasIssue) };
}

/** 専任 N 人の、間接業務の回答。困りごとは既定であり。 */
export function createIndirectTaskAnswer(
  indirectTaskId: string,
  dedicatedCount: number | undefined,
  systemPercent = 0,
  hasIssue = true,
) {
  return { indirectTaskId, ...createLaborFields(dedicatedCount, systemPercent, hasIssue) };
}
