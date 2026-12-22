import { assertNever } from "../utils/assertNever";
import { INPUT_STEPS, type InputStep } from "./draft";

/** アプリの画面。入力は、ステップごとに別の画面として数える。 */
export type Screen =
  | { readonly kind: "home" }
  | { readonly kind: "privacyPolicy" }
  | { readonly kind: "input"; readonly step: InputStep }
  | { readonly kind: "result" };

/** ホーム画面。 */
export const HOME_SCREEN: Screen = { kind: "home" };

/** 保持している診断の内容のうち、画面を出せるかの判定に使うもの。 */
export type HeldContent = {
  /** 保持している入力のステップ。入力を保持していないときは null。 */
  readonly inputStep: InputStep | null;
  readonly hasDiagnosis: boolean;
};

/**
 * 画面を出せるか。入力の画面は入力を、診断結果の画面は診断結果を、保持していないときは出せない。
 * 入力のステップへ進む移動は、質問の生成を飛ばさないため、保持している入力のステップより深いステップへは出せない。
 */
export function canShowScreen(screen: Screen, held: HeldContent, isMovingForward: boolean): boolean {
  switch (screen.kind) {
    case "home":
    case "privacyPolicy":
      return true;
    case "input":
      return held.inputStep !== null && (!isMovingForward || screen.step <= held.inputStep);
    case "result":
      return held.hasDiagnosis;
    default:
      return assertNever(screen);
  }
}

/** 履歴の状態を持たずに始まったときに、保持している内容から、ホームの後ろに補う画面。入力は最初のステップから、保持している入力のステップまで補う。 */
export function listRestoredScreens(held: HeldContent): readonly Screen[] {
  const { inputStep } = held;
  const inputScreens: readonly Screen[] =
    inputStep === null
      ? []
      : Object.values(INPUT_STEPS)
          .filter((step) => step <= inputStep)
          .map((step) => ({ kind: "input", step }));
  return held.hasDiagnosis ? [...inputScreens, { kind: "result" }] : inputScreens;
}
