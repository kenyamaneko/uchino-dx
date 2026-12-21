/** ケースの 1 ステップ。Given は、前提が無いときや、直前のステップの結果の状態が前提のときに省略する。 */
export type CaseStep = {
  Given?: string;
  When: readonly [string, ...string[]];
  Then: string;
};

/** ケースのステップ。2 つ以上にするのは、シナリオテストとリカバリーテストだけ。 */
export type CaseSteps = readonly [CaseStep, ...CaseStep[]];

/** ケースの定義。 */
export type CaseDefinition = { steps: CaseSteps };

function composeStepName(step: CaseStep): string {
  const operations = step.When.map((operation, index) =>
    index === step.When.length - 1 ? `${operation}と` : operation,
  );
  return [step.Given, ...operations, step.Then].filter(Boolean).join("、");
}

/** ケースのステップから、テストの名前を作る。 */
export function composeCaseName(steps: CaseSteps): string {
  return steps.map(composeStepName).join("→");
}

type AnnotatableTest = (
  name: string,
  body: (context: { annotate: (message: string, type: string) => Promise<unknown> }) => Promise<void>,
) => void;

export function createDefineCase(test: AnnotatableTest) {
  return ({ steps }: CaseDefinition, body: () => void | Promise<void>): void => {
    test(composeCaseName(steps), async ({ annotate }) => {
      for (const step of steps) {
        if (step.Given) await annotate(step.Given, "Given");
        for (const operation of step.When) await annotate(operation, "When");
        await annotate(step.Then, "Then");
      }
      await body();
    });
  };
}
