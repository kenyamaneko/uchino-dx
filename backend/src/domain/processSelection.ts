import { type Business, type BusinessForm, FORM_GROUPS } from "./businessChoices";
import type { DiagnosisType, Process } from "./diagnosisInput";
import { InvalidDiagnosisRequestError } from "./errors";

/**
 * 選んだ形態から、診断の対象になりうる固有プロセスを選ぶ。
 * 適用形態が元から紐づかない固有プロセスと、選んだ形態のいずれかに適用される固有プロセスが対象。
 */
export function listCandidateProcesses(processes: readonly Process[], selectedFormIds: readonly string[]): Process[] {
  return processes.filter(
    (process) =>
      process.businessFormIds.length === 0 ||
      process.businessFormIds.some((formId) => selectedFormIds.includes(formId)),
  );
}

/**
 * 選んだ形態が、ビジネスの選択対象の形態区分の形態で、選択対象の区分ごとに1つ以上あることを確かめる。
 * 合わないときは InvalidDiagnosisRequestError になる。
 */
export function verifySelectedForms(
  business: Business,
  businessForms: readonly BusinessForm[],
  selectedFormIds: readonly string[],
): void {
  const selectedForms = selectedFormIds.map((formId) => {
    const form = businessForms.find((candidate) => candidate.id === formId);
    if (form === undefined) {
      throw new InvalidDiagnosisRequestError(`選んだ形態が存在しない: ${formId}`);
    }
    return form;
  });
  const isSelectable = (group: BusinessForm["formGroup"]) =>
    group === "sales" ? business.hasSalesForm : business.hasContractForm;
  for (const form of selectedForms) {
    if (!isSelectable(form.formGroup)) {
      throw new InvalidDiagnosisRequestError(`ビジネスが選択対象にしていない形態を選んでいる: ${form.id}`);
    }
  }
  const requiredGroups = FORM_GROUPS.filter(isSelectable);
  for (const group of requiredGroups) {
    if (!selectedForms.some((form) => form.formGroup === group)) {
      const groupName = group === "sales" ? "販売形態" : "受注形態";
      throw new InvalidDiagnosisRequestError(`${groupName}を1つも選んでいない`);
    }
  }
}

/** 回答と、回答された固有プロセス。 */
export type AnsweredProcess<T> = {
  readonly process: Process;
  readonly answer: T;
};

/**
 * 回答されたプロセスIDを、診断の対象の固有プロセスの中から探し、回答と組にして返す。順序は回答の順。
 * 対象にない、診断区分が違う、または重複しているときは InvalidDiagnosisRequestError になる。
 */
export function resolveAnsweredProcesses<T extends { readonly processId: string }>(
  candidates: readonly Process[],
  diagnosisType: DiagnosisType,
  answers: readonly T[],
): AnsweredProcess<T>[] {
  const seen = new Set<string>();
  return answers.map((answer) => {
    const process = candidates.find((candidate) => candidate.id === answer.processId);
    if (process === undefined || process.diagnosisType !== diagnosisType) {
      throw new InvalidDiagnosisRequestError(
        `回答された固有プロセスが、診断区分『${diagnosisType}』の診断の対象にない: ${answer.processId}`,
      );
    }
    if (seen.has(answer.processId)) {
      throw new InvalidDiagnosisRequestError(`プロセスの回答が重複している: ${answer.processId}`);
    }
    seen.add(answer.processId);
    return { process, answer };
  });
}
