import type { DiagnoseResponse } from "@uchino-dx/api-contract";
import { buildIndirectRows, type ReportContext } from "../../domain/report";
import { Rating } from "./Rating";
import { SystemizationScore } from "./SystemizationScore";

/** 間接部門の困り度合いとシステム化状況を表示する。 */
export function IndirectPage(props: { readonly response: DiagnoseResponse; readonly context: ReportContext }) {
  const rows = buildIndirectRows(props.context, props.response);
  return (
    <section className="report-page" aria-labelledby="indirect-page-title">
      <div className="report-page__body">
        <h2 id="indirect-page-title" className="report-heading">
          <span className="section-icon" aria-hidden="true">
            📋
          </span>
          間接部門のシステム化状況
        </h2>
        {rows.length === 0 ? (
          <p>回答された間接業務はありません。</p>
        ) : (
          <div className="table-scroll">
            <table className="report-table">
              <thead>
                <tr>
                  <th scope="col">業務</th>
                  <th scope="col">困りごと</th>
                  <th scope="col">システム化状況</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.indirectTaskId} className={row.isProposalTarget ? "is-target" : undefined}>
                    <th scope="row">
                      {row.name}
                      {row.isProposalTarget ? <span className="visually-hidden">（提案の対象）</span> : null}
                    </th>
                    <td>
                      {row.issueDegree === 0 ? (
                        <>
                          <span aria-hidden="true">—</span>
                          <span className="visually-hidden">困りごとなし</span>
                        </>
                      ) : (
                        <Rating kind="issue" value={row.issueDegree} />
                      )}
                    </td>
                    <td>
                      <SystemizationScore score={row.systemization.score} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
