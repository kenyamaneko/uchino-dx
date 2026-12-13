import type { DiagnoseResponse } from "@uchino-dx/api-contract";
import { REPORT_PAGE_NUMBERS } from "../../constants/report";
import { buildIndirectChartRows, type ReportContext } from "../../domain/report";
import { IndirectChart } from "./IndirectChart";
import { PageFooter } from "./PageFooter";

/** 診断結果の3ページ目。間接部門のシステム化状況。 */
export function IndirectPage(props: { readonly response: DiagnoseResponse; readonly context: ReportContext }) {
  const rows = buildIndirectChartRows(props.context, props.response);
  return (
    <section className="report-page" aria-labelledby="indirect-page-title">
      <div className="report-page__body">
        <h2 id="indirect-page-title" className="report-title">
          間接部門
        </h2>
        <p className="description">業務ごとのシステム化状況</p>
        {rows.length === 0 ? <p>回答された間接業務はありません。</p> : <IndirectChart rows={rows} />}
      </div>
      <PageFooter businessName={props.context.businessName} pageNumber={REPORT_PAGE_NUMBERS.indirect} />
    </section>
  );
}
