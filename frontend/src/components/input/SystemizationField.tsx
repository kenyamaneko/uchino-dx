import { PERCENT_TOTAL, SYSTEM_PERCENT_STEP, type Systemization } from "@uchino-dx/api-contract";
import { type KeyboardEvent, useEffect, useId, useState } from "react";
import {
  canChooseSystemUsage,
  type MixBoundaryIndex,
  type MixShareKind,
  moveBoundary,
  setShare,
  setSystemUsage,
} from "../../domain/systemizationMix";
import { assertNever } from "../../utils/assertNever";

const SYSTEMIZATION_METHOD_LABELS: Record<MixShareKind, string> = {
  paperAndVerbal: "紙・口頭",
  spreadsheet: "Excel・スプレッドシート",
  system: "システム",
};

const SYSTEMIZATION_METHOD_COLORS: Record<MixShareKind, string> = {
  paperAndVerbal: "var(--color-share-paper)",
  spreadsheet: "var(--color-share-spreadsheet)",
  system: "var(--color-share-system)",
};

const SHARE_KINDS = ["paperAndVerbal", "spreadsheet", "system"] as const satisfies readonly MixShareKind[];

const BOUNDARY_INDEXES = [0, 1] as const satisfies readonly MixBoundaryIndex[];

const BOUNDARY_LABELS: Record<MixBoundaryIndex, string> = {
  0: `${SYSTEMIZATION_METHOD_LABELS.paperAndVerbal}と${SYSTEMIZATION_METHOD_LABELS.spreadsheet}の境界`,
  1: `${SYSTEMIZATION_METHOD_LABELS.spreadsheet}と${SYSTEMIZATION_METHOD_LABELS.system}の境界`,
};

function describeBoundaryValue(systemization: Systemization, index: MixBoundaryIndex): string {
  return index === 0
    ? `${SYSTEMIZATION_METHOD_LABELS.paperAndVerbal} ${systemization.paperAndVerbalPercent}%`
    : `${SYSTEMIZATION_METHOD_LABELS.system} ${systemization.systemPercent}%`;
}

function readShare(systemization: Systemization, kind: MixShareKind): number {
  switch (kind) {
    case "paperAndVerbal":
      return systemization.paperAndVerbalPercent;
    case "spreadsheet":
      return systemization.spreadsheetPercent;
    case "system":
      return systemization.systemPercent;
    default:
      return assertNever(kind);
  }
}

function ShareInput(props: {
  readonly kind: MixShareKind;
  readonly value: number;
  readonly onCommit: (value: number) => void;
}) {
  const inputId = useId();
  const [text, setText] = useState(String(props.value));
  useEffect(() => setText(String(props.value)), [props.value]);

  function commitShare(): void {
    if (text.trim() === "") return;
    props.onCommit(Number(text));
    setText(String(props.value));
  }

  return (
    <div className="share-input">
      <label className="share-input__label" htmlFor={inputId}>
        <span
          className="share-input__swatch"
          style={{ backgroundColor: SYSTEMIZATION_METHOD_COLORS[props.kind] }}
          aria-hidden="true"
        />
        {SYSTEMIZATION_METHOD_LABELS[props.kind]}
      </label>
      <span className="share-input__control">
        <input
          id={inputId}
          type="number"
          required
          min={0}
          max={PERCENT_TOTAL}
          step={SYSTEM_PERCENT_STEP}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onBlur={commitShare}
          onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commitShare();
            }
          }}
        />
        <span>%</span>
      </span>
    </div>
  );
}

/**
 * 業務を構成する作業を主に使う方法で数えた、紙・口頭、Excel・スプレッドシート、システムの割合の入力。
 * 割合は10%刻みで合計100%。システムの割合が0%のときは、データ分析・データ連携を選べない。
 */
export function SystemizationField(props: {
  readonly label: string;
  readonly value: Systemization;
  readonly onChange: (value: Systemization) => void;
}) {
  const headingId = useId();
  const { value } = props;
  const first = value.paperAndVerbalPercent;
  const second = first + value.spreadsheetPercent;
  const boundaries: readonly [number, number] = [first, second];
  const track = `linear-gradient(to right, ${SYSTEMIZATION_METHOD_COLORS.paperAndVerbal} 0 ${first}%, ${SYSTEMIZATION_METHOD_COLORS.spreadsheet} ${first}% ${second}%, ${SYSTEMIZATION_METHOD_COLORS.system} ${second}% ${PERCENT_TOTAL}%)`;
  const isUsageEnabled = canChooseSystemUsage(value);
  const isFirstRangeCovered = first === second && second === PERCENT_TOTAL;

  return (
    <section className="system-card" aria-labelledby={headingId}>
      <h4 id={headingId}>{`${props.label}のシステム化状況`}</h4>
      <div className="mix-slider">
        <div className="mix-slider__track" style={{ background: track }} />
        {BOUNDARY_INDEXES.map((index) => (
          <input
            key={index}
            type="range"
            className={index === 0 && isFirstRangeCovered ? "mix-range mix-range--raised" : "mix-range"}
            min={0}
            max={PERCENT_TOTAL}
            step={SYSTEM_PERCENT_STEP}
            value={boundaries[index]}
            aria-label={BOUNDARY_LABELS[index]}
            aria-valuetext={describeBoundaryValue(value, index)}
            onChange={(event) => props.onChange(moveBoundary(value, index, Number(event.target.value)))}
          />
        ))}
      </div>
      <div className="share-inputs">
        {SHARE_KINDS.map((kind) => (
          <ShareInput
            key={kind}
            kind={kind}
            value={readShare(value, kind)}
            onCommit={(share) => props.onChange(setShare(value, kind, share))}
          />
        ))}
      </div>
      <fieldset className="system-usage" disabled={!isUsageEnabled}>
        <legend>システムの活用</legend>
        <label className="inline-choice">
          <input
            type="checkbox"
            checked={value.usesDataAnalysis}
            onChange={(event) => props.onChange(setSystemUsage(value, "usesDataAnalysis", event.target.checked))}
          />
          システムのデータを分析している
        </label>
        <label className="inline-choice">
          <input
            type="checkbox"
            checked={value.usesDataLinkage}
            onChange={(event) => props.onChange(setSystemUsage(value, "usesDataLinkage", event.target.checked))}
          />
          関連業務とシステムでデータを連携している
        </label>
      </fieldset>
    </section>
  );
}
