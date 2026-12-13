import { PERCENT_TOTAL } from "@uchino-dx/api-contract";
import { SYSTEMIZATION_SCORE_MAX } from "../../constants/labels";
import { buildAxisTicks, formatSystemizationBreakdown, type IndirectChartRow } from "../../domain/report";

const SCORE_AXIS_DIVISIONS = 5;
const SCORE_TEXT_WIDTH_REM = 10;
const SCORE_TEXT_OFFSET_REM = 1.5;
const ROW_CENTER_OFFSET = 0.5;

function toPercent(value: number, max: number): number {
  return (value / max) * PERCENT_TOTAL;
}

/** 間接業務ごとのシステム化状況（折れ線）を図に出す。 */
export function IndirectChart(props: { readonly rows: readonly IndirectChartRow[] }) {
  const { rows } = props;
  const scoreTicks = buildAxisTicks(SYSTEMIZATION_SCORE_MAX, SCORE_AXIS_DIVISIONS);
  const plotRows = rows.map((row, index) => ({
    row,
    point: { x: toPercent(row.systemization.score, SYSTEMIZATION_SCORE_MAX), y: index + ROW_CENTER_OFFSET },
  }));
  return (
    <div className="indirect-chart">
      <div className="indirect-chart__legend" aria-hidden="true">
        <span className="indirect-chart__legend-line">システム化状況（0〜{SYSTEMIZATION_SCORE_MAX}点）</span>
      </div>
      <div className="indirect-chart__body">
        <svg
          className="indirect-chart__overlay"
          viewBox={`0 0 ${PERCENT_TOTAL} ${rows.length}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <polyline
            className="indirect-chart__line"
            points={plotRows.map(({ point }) => `${point.x},${point.y}`).join(" ")}
          />
        </svg>
        <ol className="indirect-chart__rows">
          {plotRows.map(({ row, point }) => {
            const scoreLeft = `clamp(0px, calc(${point.x}% - ${SCORE_TEXT_OFFSET_REM}rem), calc(${PERCENT_TOTAL}% - ${SCORE_TEXT_WIDTH_REM}rem))`;
            return (
              <li
                key={row.indirectTaskId}
                className={row.isProposalTarget ? "indirect-chart__row is-target" : "indirect-chart__row"}
              >
                <div className="indirect-chart__label">
                  <span className="indirect-chart__name">
                    {row.name}
                    {row.isProposalTarget ? <span className="visually-hidden">（提案の対象）</span> : null}
                  </span>
                </div>
                <div className="indirect-chart__plot">
                  <span className="indirect-chart__dot" aria-hidden="true" style={{ left: `${point.x}%` }} />
                  <span
                    className="indirect-chart__score"
                    style={{ left: scoreLeft, width: `${SCORE_TEXT_WIDTH_REM}rem` }}
                  >
                    {`${row.systemization.score}点・${formatSystemizationBreakdown(row.systemization)}`}
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
      <div className="indirect-chart__axis indirect-chart__axis--bottom" aria-hidden="true">
        {scoreTicks.map((tick) => (
          <span key={tick} style={{ left: `${toPercent(tick, SYSTEMIZATION_SCORE_MAX)}%` }}>
            {tick === SYSTEMIZATION_SCORE_MAX ? `${tick}点` : tick}
          </span>
        ))}
      </div>
    </div>
  );
}
