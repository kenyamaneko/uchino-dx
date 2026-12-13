import type { Issue, Workload } from "../../domain/diagnosisAnswers";
import type { ProposalTarget } from "../../domain/investmentProposal";
import { describeStrengthAnswers, describeSystemization } from "./prompts";

function describeIssue(issue: Issue) {
  return issue.hasIssue ? { 困りごと: "ある", 内容: issue.detail } : { 困りごと: "ない" };
}

function describeWorkload(workload: Workload) {
  return {
    専任人数: workload.dedicatedCount ?? "未入力",
    兼任人数: workload.concurrentCount ?? "未入力",
    "兼任者1人あたりの時間配分(%)": workload.concurrentTimeSharePercent ?? "未入力",
  };
}

/** 提案の対象を、AI に渡す形にする。 */
export function describeTarget(target: ProposalTarget) {
  const common = {
    ID: target.id,
    投資区分: target.kind === "offenseInvestment" ? "攻めの投資" : "守りの投資",
    種類: target.type === "process" ? "固有プロセス" : "間接業務",
    名称: target.name,
    システム化状況: describeSystemization(target.systemization),
  };
  if (target.kind === "offenseInvestment") {
    return { ...common, コア度: target.coreness, 回答: describeStrengthAnswers(target.answers) };
  }
  return {
    ...common,
    ...(target.type === "indirect_task" ? { 確認する内容: target.checkContent } : {}),
    ...describeIssue(target.issue),
    担当人数と時間配分: describeWorkload(target.workload),
    専任換算人数: target.fullTimeEquivalent ?? "未算定",
    システム未導入分の専任換算人数: target.notIntroducedFullTimeEquivalent ?? "未算定",
  };
}
