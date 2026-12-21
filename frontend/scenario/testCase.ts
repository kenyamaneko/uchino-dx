import type { TestDetailsAnnotation, TestInfo, TestType } from "@playwright/test";
import { type CaseDefinition, type CaseStep, composeCaseName } from "../../test/testCase";

function composeStepAnnotations(step: CaseStep): TestDetailsAnnotation[] {
  const given = step.Given ? [{ type: "Given", description: step.Given }] : [];
  const whens = step.When.map((operation) => ({ type: "When", description: operation }));
  return [...given, ...whens, { type: "Then", description: step.Then }];
}

export function defineCase<TestArgs extends object, WorkerArgs extends object>(
  test: TestType<TestArgs, WorkerArgs>,
  { steps }: CaseDefinition,
  body: (args: TestArgs & WorkerArgs, testInfo: TestInfo) => Promise<void>,
): void {
  test(composeCaseName(steps), { annotation: steps.flatMap(composeStepAnnotations) }, body);
}
