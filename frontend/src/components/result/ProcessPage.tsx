import type { DiagnoseResponse, ProcessLink } from "@uchino-dx/api-contract";
import { CORENESS_MAX, SYSTEMIZATION_SCORE_MAX } from "../../constants/labels";
import { REPORT_PAGE_NUMBERS } from "../../constants/report";
import { buildProcessRows, formatSystemizationBreakdown, type ReportContext } from "../../domain/report";
import { StatusMessage } from "../common/StatusMessage";
import { PageFooter } from "./PageFooter";
import { ProcessDiagram } from "./ProcessDiagram";
import { StarRating } from "./StarRating";

const PROCESS_LINKS_UNAVAILABLE_MESSAGE = "プロセスのつながりを読み取れなかったため、矢印なしで表示しています。";

/** 診断結果の2ページ目。貴社のプロセスの図と、強みとシステム化状況の表。 */
export function ProcessPage(props: {
  readonly response: DiagnoseResponse;
  readonly context: ReportContext;
  readonly links: readonly ProcessLink[] | null;
}) {
  const rows = buildProcessRows(props.context, props.response);
  const diagramProcesses = rows.map((row) => ({
    id: row.processId,
    name: row.name,
    isProposalTarget: row.isProposalTarget,
  }));
  return (
    <section className="report-page" aria-labelledby="process-page-title">
      <div className="report-page__body">
        <h2 id="process-page-title" className="report-title">
          貴社のプロセス
        </h2>
        <p className="description">
          以下は、バリューチェーンという手法に基づいて、貴社の業務内容を分析した結果です。
          <br />
          プロセスのつながりはAIが業務の意味から決めたため、貴社の実際の流れと異なる場合があります。
        </p>
        {props.links === null ? <StatusMessage tone="error">{PROCESS_LINKS_UNAVAILABLE_MESSAGE}</StatusMessage> : null}
        <ProcessDiagram processes={diagramProcesses} links={props.links ?? []} />
        <h3 className="report-subtitle">強みとシステム化状況</h3>
        <p className="description">{`自社の強みは${CORENESS_MAX}点、システム化状況は${SYSTEMIZATION_SCORE_MAX}点が満点です。`}</p>
        <div className="table-scroll">
          <table className="report-table">
            <thead>
              <tr>
                <th scope="col">プロセス</th>
                <th scope="col">自社の強み</th>
                <th scope="col">システム化状況</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.processId} className={row.isProposalTarget ? "is-target" : undefined}>
                  <th scope="row">
                    {row.name}
                    {row.isProposalTarget ? <span className="visually-hidden">（提案の対象）</span> : null}
                  </th>
                  <td>
                    {row.coreness === null ? (
                      <>
                        <span aria-hidden="true">—</span>
                        <span className="visually-hidden">評価なし</span>
                      </>
                    ) : (
                      <StarRating coreness={row.coreness} />
                    )}
                  </td>
                  <td>
                    <strong className="score">{`${row.systemization.score}/${SYSTEMIZATION_SCORE_MAX}点`}</strong>
                    <span className="breakdown">{formatSystemizationBreakdown(row.systemization)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <PageFooter businessName={props.context.businessName} pageNumber={REPORT_PAGE_NUMBERS.process} />
    </section>
  );
}
