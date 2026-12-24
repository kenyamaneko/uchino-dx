import type { Issue } from "../../domain/diagnosisAnswers";
import type { ProposalTarget } from "../../domain/investmentProposal";
import { describeStrengthAnswers, describeSystemization } from "./prompts";

function describeIssue(issue: Issue) {
  return issue.hasIssue ? { 困りごと: "ある", 内容: issue.detail } : { 困りごと: "ない" };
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
    困り度合い: target.issueDegree,
    負担の度合い: target.workloadDegree,
  };
}
