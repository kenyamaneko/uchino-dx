import { describe, expect } from "vitest";
import { defineCase, type Viewpoint } from "../test/defineCase";
import { createTestId } from "../test/testId";
import {
  type DefenseInvestmentEvaluation,
  listNoProposalReasons,
  type NoProposalReason,
  type OffenseInvestmentEvaluation,
  selectDefenseInvestmentTargets,
  selectOffenseInvestmentTargets,
} from "./investmentSelection";

function createDefenseEvaluation(
  overrides: Partial<DefenseInvestmentEvaluation> & { id: string },
): DefenseInvestmentEvaluation {
  return {
    type: "process",
    order: 0,
    hasIssue: true,
    notIntroducedFullTimeEquivalent: 1,
    ...overrides,
  };
}

function createOffenseEvaluation(overrides: Partial<OffenseInvestmentEvaluation> & { id: string }) {
  return { coreness: 2, corenessRank: 0, ...overrides };
}

const SELECT_FROM_FOUR_BUSINESSES =
  "困りごとがあり、システム未導入分の専任換算人数が 5 人・4 人・3 人・2 人の業務 4 件を指定して、守りの投資の対象を選ぶ";
const NO_DEFENSE_INVESTMENT_TARGET = "選ばれる業務は 0 件になる";

describe("[本体:IT導入提案:診断の実行]攻めの投資の対象の選定", () => {
  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          When: ["コア度 2 点の固有プロセス 1 件を指定して、攻めの投資の対象を選ぶ"],
          Then: "選ばれる固有プロセスは 1 件になる",
        },
      ],
    },
    () => {
      const selected = selectOffenseInvestmentTargets([createOffenseEvaluation({ id: createTestId(1), coreness: 2 })]);

      expect(selected.map((target) => target.id)).toEqual([createTestId(1)]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          When: ["コア度 1 点の固有プロセス 1 件を指定して、攻めの投資の対象を選ぶ"],
          Then: "選ばれる固有プロセスは 0 件になる",
        },
      ],
    },
    () => {
      const selected = selectOffenseInvestmentTargets([createOffenseEvaluation({ id: createTestId(1), coreness: 1 })]);

      expect(selected).toEqual([]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [
        {
          When: ["固有プロセス 0 件を指定して、攻めの投資の対象を選ぶ"],
          Then: "選ばれる固有プロセスは 0 件になる",
        },
      ],
    },
    () => {
      expect(selectOffenseInvestmentTargets([])).toEqual([]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [
            "AI がコア度の高い順に『接客する』『販売する』と並べた、コア度 2 点の『接客する』とコア度 3 点の『販売する』を指定して、攻めの投資の対象を選ぶ",
          ],
          Then: "選ばれる固有プロセスは、コア度 3 点の『販売する』、コア度 2 点の『接客する』の順に並ぶ",
        },
      ],
    },
    () => {
      const selected = selectOffenseInvestmentTargets([
        createOffenseEvaluation({ id: createTestId(1), coreness: 2, corenessRank: 0 }),
        createOffenseEvaluation({ id: createTestId(2), coreness: 3, corenessRank: 1 }),
      ]);

      expect(selected.map((target) => target.id)).toEqual([createTestId(2), createTestId(1)]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [
            "AI がコア度の高い順に『販売する』『接客する』と並べた、どちらもコア度 2 点の『接客する』と『販売する』を指定して、攻めの投資の対象を選ぶ",
          ],
          Then: "選ばれる固有プロセスは、AI が並べた順に、『販売する』『接客する』の順に並ぶ",
        },
      ],
    },
    () => {
      const selected = selectOffenseInvestmentTargets([
        createOffenseEvaluation({ id: createTestId(1), coreness: 2, corenessRank: 1 }),
        createOffenseEvaluation({ id: createTestId(2), coreness: 2, corenessRank: 0 }),
      ]);

      expect(selected.map((target) => target.id)).toEqual([createTestId(2), createTestId(1)]);
    },
  );
});

describe("[本体:IT導入提案:診断の実行]守りの投資の対象の選定", () => {
  const createFourEvaluations = () => [
    createDefenseEvaluation({ id: createTestId(1), notIntroducedFullTimeEquivalent: 2 }),
    createDefenseEvaluation({ id: createTestId(2), notIntroducedFullTimeEquivalent: 5 }),
    createDefenseEvaluation({ id: createTestId(3), notIntroducedFullTimeEquivalent: 3 }),
    createDefenseEvaluation({ id: createTestId(4), notIntroducedFullTimeEquivalent: 4 }),
  ];

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["境界値", "件数・有無"],
      steps: [
        {
          When: [SELECT_FROM_FOUR_BUSINESSES],
          Then: "選ばれる業務は 3 件になる",
        },
      ],
    },
    () => {
      expect(selectDefenseInvestmentTargets(createFourEvaluations())).toHaveLength(3);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          When: [
            "困りごとがあり、システム未導入分の専任換算人数が 3 人・2 人・1 人の業務 3 件を指定して、守りの投資の対象を選ぶ",
          ],
          Then: "選ばれる業務は 3 件になる",
        },
      ],
    },
    () => {
      const selected = selectDefenseInvestmentTargets([
        createDefenseEvaluation({ id: createTestId(1), notIntroducedFullTimeEquivalent: 3 }),
        createDefenseEvaluation({ id: createTestId(2), notIntroducedFullTimeEquivalent: 2 }),
        createDefenseEvaluation({ id: createTestId(3), notIntroducedFullTimeEquivalent: 1 }),
      ]);

      expect(selected).toHaveLength(3);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["件数・有無"],
      steps: [{ When: ["業務 0 件を指定して、守りの投資の対象を選ぶ"], Then: NO_DEFENSE_INVESTMENT_TARGET }],
    },
    () => {
      expect(selectDefenseInvestmentTargets([])).toEqual([]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [SELECT_FROM_FOUR_BUSINESSES],
          Then: "選ばれる業務は、システム未導入分の専任換算人数が 5 人、4 人、3 人の順に並ぶ",
        },
      ],
    },
    () => {
      const selected = selectDefenseInvestmentTargets(createFourEvaluations());

      expect(selected.map((target) => target.id)).toEqual([createTestId(2), createTestId(4), createTestId(3)]);
    },
  );

  const notSelectedCases = [
    {
      when: "困りごとがなく、システム未導入分の専任換算人数が 1 人の業務 1 件を指定して、守りの投資の対象を選ぶ",
      viewpoints: [],
      evaluation: createDefenseEvaluation({ id: createTestId(1), hasIssue: false }),
    },
    {
      when: "困りごとがあり、システム未導入分の専任換算人数が 0 人の業務 1 件を指定して、守りの投資の対象を選ぶ",
      viewpoints: ["境界値"],
      evaluation: createDefenseEvaluation({ id: createTestId(1), notIntroducedFullTimeEquivalent: 0 }),
    },
    {
      when: "困りごとがあり、システム未導入分の専任換算人数を算定できない業務 1 件を指定して、守りの投資の対象を選ぶ",
      viewpoints: [],
      evaluation: createDefenseEvaluation({
        id: createTestId(1),
        notIntroducedFullTimeEquivalent: undefined,
      }),
    },
  ] as const;

  for (const row of notSelectedCases) {
    defineCase(
      {
        種別: "単体テスト",
        正常異常: "正常系",
        観点: row.viewpoints,
        steps: [{ When: [row.when], Then: NO_DEFENSE_INVESTMENT_TARGET }],
      },
      () => {
        expect(selectDefenseInvestmentTargets([row.evaluation])).toEqual([]);
      },
    );
  }

  const selectedSingleCases = [
    {
      when: "困りごとがあり、システム未導入分の専任換算人数が 0.001 人の業務 1 件を指定して、守りの投資の対象を選ぶ",
      result: "選ばれる業務は 1 件になる",
      viewpoints: ["境界値"],
      evaluation: createDefenseEvaluation({ id: createTestId(1), notIntroducedFullTimeEquivalent: 0.001 }),
    },
  ] as const;

  for (const row of selectedSingleCases) {
    defineCase(
      {
        種別: "単体テスト",
        正常異常: "正常系",
        観点: row.viewpoints,
        steps: [{ When: [row.when], Then: row.result }],
      },
      () => {
        const selected = selectDefenseInvestmentTargets([row.evaluation]);

        expect(selected.map((target) => target.id)).toEqual([createTestId(1)]);
      },
    );
  }

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [
            "困りごとがあり、システム未導入分の専任換算人数が 0 人の業務と、困りごとがあり、システム未導入分の専任換算人数が 2 人の業務を指定して、守りの投資の対象を選ぶ",
          ],
          Then: "システム未導入分の専任換算人数が 2 人の業務だけが選ばれる",
        },
      ],
    },
    () => {
      const selected = selectDefenseInvestmentTargets([
        createDefenseEvaluation({ id: createTestId(1), notIntroducedFullTimeEquivalent: 0 }),
        createDefenseEvaluation({ id: createTestId(2), notIntroducedFullTimeEquivalent: 2 }),
      ]);

      expect(selected.map((target) => target.id)).toEqual([createTestId(2)]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [
            "困りごとがあり、システム未導入分の専任換算人数がどちらも 2 人の、表示順 1 の固有プロセスと、導入しやすさの順位 9 の間接業務を指定して、守りの投資の対象を選ぶ",
          ],
          Then: "導入しやすさの順位 9 の間接業務、表示順 1 の固有プロセスの順に選ばれる",
        },
      ],
    },
    () => {
      const selected = selectDefenseInvestmentTargets([
        createDefenseEvaluation({ id: createTestId(1), type: "process", order: 1, notIntroducedFullTimeEquivalent: 2 }),
        createDefenseEvaluation({
          id: createTestId(2),
          type: "indirect_task",
          order: 9,
          notIntroducedFullTimeEquivalent: 2,
        }),
      ]);

      expect(selected.map((target) => target.id)).toEqual([createTestId(2), createTestId(1)]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [
            "困りごとがあり、システム未導入分の専任換算人数がどちらも 2 人の、導入しやすさの順位 5 と順位 2 の間接業務を指定して、守りの投資の対象を選ぶ",
          ],
          Then: "導入しやすさの順位 2 の間接業務、順位 5 の間接業務の順に選ばれる",
        },
      ],
    },
    () => {
      const selected = selectDefenseInvestmentTargets([
        createDefenseEvaluation({
          id: createTestId(1),
          type: "indirect_task",
          order: 5,
          notIntroducedFullTimeEquivalent: 2,
        }),
        createDefenseEvaluation({
          id: createTestId(2),
          type: "indirect_task",
          order: 2,
          notIntroducedFullTimeEquivalent: 2,
        }),
      ]);

      expect(selected.map((target) => target.id)).toEqual([createTestId(2), createTestId(1)]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [
            "困りごとがあり、システム未導入分の専任換算人数がどちらも 2 人の、表示順 3 と表示順 1 の固有プロセスを指定して、守りの投資の対象を選ぶ",
          ],
          Then: "表示順 1 の固有プロセス、表示順 3 の固有プロセスの順に選ばれる",
        },
      ],
    },
    () => {
      const selected = selectDefenseInvestmentTargets([
        createDefenseEvaluation({ id: createTestId(1), type: "process", order: 3, notIntroducedFullTimeEquivalent: 2 }),
        createDefenseEvaluation({ id: createTestId(2), type: "process", order: 1, notIntroducedFullTimeEquivalent: 2 }),
      ]);

      expect(selected.map((target) => target.id)).toEqual([createTestId(2), createTestId(1)]);
    },
  );
});

describe("[本体:IT導入提案:診断の実行]提案が1件もないときの理由の判定", () => {
  const NO_RELATED_PROCESS_AND_NO_TROUBLE =
    "提案が1件もないときの理由は、『no_related_process』『no_labor_saving_issue』の順に 2 件になる";
  const NO_RELATED_PROCESS_AND_NOT_INTRODUCED_ZERO =
    "提案が1件もないときの理由は、『no_related_process』『labor_saving_systemized』の順に 2 件になる";
  const NO_RELATED_PROCESS_AND_UNMEASURABLE =
    "提案が1件もないときの理由は、『no_related_process』『labor_saving_unmeasurable』の順に 2 件になる";

  type ReasonCase = {
    when: string;
    viewpoints: readonly Viewpoint[];
    offenseInvestmentEvaluations: readonly OffenseInvestmentEvaluation[];
    defenseInvestmentEvaluations: readonly DefenseInvestmentEvaluation[];
  };

  const noRelatedProcessCases: readonly ReasonCase[] = [
    {
      when: "価値創出の固有プロセス 0 件と省力化の業務 0 件を指定して、提案が1件もないときの理由を求める",
      viewpoints: ["件数・有無"],
      offenseInvestmentEvaluations: [],
      defenseInvestmentEvaluations: [],
    },
    {
      when: "コア度 1 点の価値創出の固有プロセス 1 件と省力化の業務 0 件を指定して、提案が1件もないときの理由を求める",
      viewpoints: ["境界値"],
      offenseInvestmentEvaluations: [{ coreness: 1, corenessRank: 0 }],
      defenseInvestmentEvaluations: [],
    },
    {
      when: "価値創出の固有プロセス 0 件と、困りごとがなく、システム未導入分の専任換算人数が 1 人の業務 1 件を指定して、提案が1件もないときの理由を求める",
      viewpoints: ["件数・有無"],
      offenseInvestmentEvaluations: [],
      defenseInvestmentEvaluations: [createDefenseEvaluation({ id: createTestId(1), hasIssue: false })],
    },
  ];

  for (const row of noRelatedProcessCases) {
    defineCase(
      {
        種別: "単体テスト",
        正常異常: "正常系",
        観点: row.viewpoints,
        steps: [{ When: [row.when], Then: NO_RELATED_PROCESS_AND_NO_TROUBLE }],
      },
      () => {
        const reasons = listNoProposalReasons(row.offenseInvestmentEvaluations, row.defenseInvestmentEvaluations);

        expect(reasons).toEqual<NoProposalReason[]>(["no_related_process", "no_labor_saving_issue"]);
      },
    );
  }

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      観点: ["境界値"],
      steps: [
        {
          When: [
            "価値創出の固有プロセス 0 件と、困りごとがあり、システム未導入分の専任換算人数が 0 人の業務 1 件を指定して、提案が1件もないときの理由を求める",
          ],
          Then: NO_RELATED_PROCESS_AND_NOT_INTRODUCED_ZERO,
        },
      ],
    },
    () => {
      const reasons = listNoProposalReasons(
        [],
        [createDefenseEvaluation({ id: createTestId(1), notIntroducedFullTimeEquivalent: 0 })],
      );

      expect(reasons).toEqual<NoProposalReason[]>(["no_related_process", "labor_saving_systemized"]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [
            "価値創出の固有プロセス 0 件と、困りごとがあり、専任換算人数を算定できない業務 1 件を指定して、提案が1件もないときの理由を求める",
          ],
          Then: NO_RELATED_PROCESS_AND_UNMEASURABLE,
        },
      ],
    },
    () => {
      const reasons = listNoProposalReasons(
        [],
        [createDefenseEvaluation({ id: createTestId(1), notIntroducedFullTimeEquivalent: undefined })],
      );

      expect(reasons).toEqual<NoProposalReason[]>(["no_related_process", "labor_saving_unmeasurable"]);
    },
  );

  defineCase(
    {
      種別: "単体テスト",
      正常異常: "正常系",
      steps: [
        {
          When: [
            "価値創出の固有プロセス 0 件と、困りごとがあり、システム未導入分の専任換算人数が 0 人の業務 1 件と、困りごとがあり、専任換算人数を算定できない業務 1 件を指定して、提案が1件もないときの理由を求める",
          ],
          Then: "提案が1件もないときの理由は、『no_related_process』『labor_saving_systemized』『labor_saving_unmeasurable』の順に 3 件になる",
        },
      ],
    },
    () => {
      const reasons = listNoProposalReasons(
        [],
        [
          createDefenseEvaluation({ id: createTestId(1), notIntroducedFullTimeEquivalent: 0 }),
          createDefenseEvaluation({
            id: createTestId(2),
            type: "indirect_task",
            notIntroducedFullTimeEquivalent: undefined,
          }),
        ],
      );

      expect(reasons).toEqual<NoProposalReason[]>([
        "no_related_process",
        "labor_saving_systemized",
        "labor_saving_unmeasurable",
      ]);
    },
  );

  const noReasonCases: readonly ReasonCase[] = [
    {
      when: "コア度 2 点の価値創出の固有プロセス 1 件と、困りごとがない業務 1 件を指定して、提案が1件もないときの理由を求める",
      viewpoints: ["件数・有無"],
      offenseInvestmentEvaluations: [{ coreness: 2, corenessRank: 0 }],
      defenseInvestmentEvaluations: [createDefenseEvaluation({ id: createTestId(1), hasIssue: false })],
    },
    {
      when: "コア度 1 点の価値創出の固有プロセス 1 件と、困りごとがあり、システム未導入分の専任換算人数が 1 人の業務 1 件を指定して、提案が1件もないときの理由を求める",
      viewpoints: ["境界値"],
      offenseInvestmentEvaluations: [{ coreness: 1, corenessRank: 0 }],
      defenseInvestmentEvaluations: [createDefenseEvaluation({ id: createTestId(1) })],
    },
  ];

  for (const row of noReasonCases) {
    defineCase(
      {
        種別: "単体テスト",
        正常異常: "正常系",
        観点: row.viewpoints,
        steps: [{ When: [row.when], Then: "提案が1件もないときの理由は 0 件になる" }],
      },
      () => {
        const reasons = listNoProposalReasons(row.offenseInvestmentEvaluations, row.defenseInvestmentEvaluations);

        expect(reasons).toEqual([]);
      },
    );
  }
});
