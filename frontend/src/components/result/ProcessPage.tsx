import type { DiagnoseResponse } from "@uchino-dx/api-contract";
import { buildProcessRows, type ReportContext } from "../../domain/report";
import { Rating } from "./Rating";
import { SystemizationScore } from "./SystemizationScore";

/** 事業部門の強みとシステム化状況を表示する。 */
export function ProcessPage(props: { readonly response: DiagnoseResponse; readonly context: ReportContext }) {
  const rows = buildProcessRows(props.context, props.response);
  return (
    <section className="report-page" aria-labelledby="process-page-title">
      <div className="report-page__body">
        <h2 id="process-page-title" className="report-heading">
          <span className="section-icon" aria-hidden="true">
            ⚙️
          </span>
          事業部門のシステム化状況
        </h2>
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
                      <Rating kind="strength" value={row.coreness} />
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
      </div>
    </section>
  );
}
