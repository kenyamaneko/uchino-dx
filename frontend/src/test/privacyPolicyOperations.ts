import { OPEN_HOME } from "./diagnosisOperations";

export const OPEN_PRIVACY_POLICY = "ホーム画面で、『プライバシーポリシー』を押す";
export const BACK_TO_HOME = "プライバシーポリシー画面で、『ホーム画面に戻る』を押す";
export const WAIT_FOR_DAILY_LIMIT_STATUS = "診断の受付状況の確認が終わるまで待つ";
export const START_NEW_DIAGNOSIS = "診断結果で、『新しい診断を始める』を押す";

export const OPEN_PRIVACY_POLICY_FROM_HOME = [OPEN_HOME, OPEN_PRIVACY_POLICY] as const;
