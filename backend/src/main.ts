import { createClaudeClient } from "./adapter/ai/claudeClient";
import { ClaudeCorenessScorer } from "./adapter/ai/claudeCorenessScorer";
import { ClaudeIndirectTaskAnalyzer } from "./adapter/ai/claudeIndirectTaskAnalyzer";
import { ClaudeInvestmentProposer } from "./adapter/ai/claudeInvestmentProposer";
import { ClaudeProcessLinkReader } from "./adapter/ai/claudeProcessLinkReader";
import { ClaudeQuestionGenerator } from "./adapter/ai/claudeQuestionGenerator";
import { D1BusinessChoicesReader } from "./adapter/database/d1BusinessChoicesReader";
import { D1BusinessProductReader } from "./adapter/database/d1BusinessProductReader";
import { D1DiagnosisInputReader } from "./adapter/database/d1DiagnosisInputReader";
import { D1IndirectProductReader } from "./adapter/database/d1IndirectProductReader";
import { D1IndirectTaskReader } from "./adapter/database/d1IndirectTaskReader";
import { createDatabase } from "./adapter/database/database";
import { SystemClock } from "./adapter/system/systemClock";
import { DurableObjectAiUsageCounter } from "./adapter/usage/durableObjectAiUsageCounter";
import { loadAiGatewaySettings, loadDailyAiOperationLimitSettings, loadIpHashKey } from "./config/environment";
import { createApp } from "./presentation/app";
import { createConsumeAiOperation } from "./usecase/aiOperationLimiter";
import { createDiagnose } from "./usecase/diagnose";
import { createGenerateQuestions } from "./usecase/generateQuestions";
import { createGetBusinessChoices } from "./usecase/getBusinessChoices";
import { createGetDailyLimitStatus } from "./usecase/getDailyLimitStatus";
import { createGetDiagnosisInput } from "./usecase/getDiagnosisInput";
import { createListIndirectTasks } from "./usecase/listIndirectTasks";
import { createReadProcessLinks } from "./usecase/readProcessLinks";

export { AiUsageCounterObject } from "./adapter/usage/aiUsageCounterObject";

/** 診断のAPIを提供する Worker。 */
export default {
  fetch(request, env) {
    const db = createDatabase(env.DB);
    const businessChoicesReader = new D1BusinessChoicesReader(db);
    const diagnosisInputReader = new D1DiagnosisInputReader(db);
    const claudeClient = createClaudeClient(loadAiGatewaySettings(env));
    const usageCounter = new DurableObjectAiUsageCounter(env.AI_USAGE_COUNTER, loadIpHashKey(env));
    const clock = new SystemClock();
    const dailyLimits = loadDailyAiOperationLimitSettings(env);
    const consumeAiOperation = createConsumeAiOperation({ usageCounter, clock, dailyLimits });
    const app = createApp({
      getBusinessChoices: createGetBusinessChoices(businessChoicesReader),
      getDiagnosisInput: createGetDiagnosisInput(diagnosisInputReader),
      listIndirectTasks: createListIndirectTasks(new D1IndirectTaskReader(db)),
      generateQuestions: createGenerateQuestions({
        businessChoicesReader,
        diagnosisInputReader,
        questionGenerator: new ClaudeQuestionGenerator(claudeClient),
        consumeAiOperation,
      }),
      readProcessLinks: createReadProcessLinks({
        businessChoicesReader,
        diagnosisInputReader,
        processLinkReader: new ClaudeProcessLinkReader(claudeClient),
        consumeAiOperation,
      }),
      diagnose: createDiagnose({
        businessChoicesReader,
        diagnosisInputReader,
        indirectTaskReader: new D1IndirectTaskReader(db),
        businessProductReader: new D1BusinessProductReader(db),
        indirectProductReader: new D1IndirectProductReader(db),
        corenessScorer: new ClaudeCorenessScorer(claudeClient),
        indirectTaskAnalyzer: new ClaudeIndirectTaskAnalyzer(claudeClient),
        investmentProposer: new ClaudeInvestmentProposer(claudeClient),
        consumeAiOperation,
      }),
      getDailyLimitStatus: createGetDailyLimitStatus({ usageLimitChecker: usageCounter, clock, dailyLimits }),
    });
    return app.fetch(request, env);
  },
} satisfies ExportedHandler<Env>;
