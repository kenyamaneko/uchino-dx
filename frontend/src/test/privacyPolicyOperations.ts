import { OPEN_HOME } from "./diagnosisOperations";

export const OPEN_PRIVACY_POLICY = "ホーム画面で、『プライバシーポリシー』を押す";
export const BACK_TO_HOME = "プライバシーポリシー画面で、『ホーム画面に戻る』を押す";

export const OPEN_PRIVACY_POLICY_FROM_HOME = [OPEN_HOME, OPEN_PRIVACY_POLICY] as const;
