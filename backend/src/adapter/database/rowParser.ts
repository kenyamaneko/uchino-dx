import { FORM_GROUPS, type FormGroup } from "../../domain/businessChoices";
import { DIAGNOSIS_TYPES, type DiagnosisType } from "../../domain/diagnosisInput";

/** 形態区分の列の値を型に変換する。未知の値はエラーにする。 */
export function parseFormGroup(value: string): FormGroup {
  const formGroup = FORM_GROUPS.find((candidate) => candidate === value);
  if (formGroup === undefined) throw new Error(`未知の形態区分: ${value}`);
  return formGroup;
}

/** 診断区分の列の値を型に変換する。未知の値はエラーにする。 */
export function parseDiagnosisType(value: string): DiagnosisType {
  const diagnosisType = DIAGNOSIS_TYPES.find((candidate) => candidate === value);
  if (diagnosisType === undefined) throw new Error(`未知の診断区分: ${value}`);
  return diagnosisType;
}

/** 0か1の整数で持つ真偽値の列を真偽値に変換する。0と1以外はエラーにする。 */
export function parseFlag(value: number): boolean {
  if (value === 1) return true;
  if (value === 0) return false;
  throw new Error(`0と1以外の真偽値: ${value}`);
}
