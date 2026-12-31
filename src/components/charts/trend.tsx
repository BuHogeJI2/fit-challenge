import { Icon } from "../ui/icon";
import { formatDuration } from "../../lib/numbers";
import type { PointerEvent } from "react";
import { DateInput } from "../ui/date-input";
import { formatDateRange, differenceInDays, formatFullDate, formatShortDate } from "../../lib/dates";
import { dateTicks, trendTicks, periods, type TPeriod } from "../../lib/stats/trend";
import { trendClasses as c } from "./trend.styles";
import type { IPeriodNavProps, IRangeProps, ITrendProps } from "./trend.types";

export function PeriodNav({
  start,
  end,
  today,
  previous,
  next,
  onEnd,
  label = "End of period",
}: IPeriodNavProps) {
  return (
    <div className={c.nav}>
      {previous && (
        <button className={c.arrow} aria-label="Previous period" onClick={() => onEnd(previous)}>
          <Icon name="Left" />
        </button>
      )}
      <DateInput
        className={c.date}
        aria-label={label}
        display={formatDateRange(start, end, today)}
        max={today}
        value={end}
        onChange={(event) => onEnd(event.target.value || today)}
      />
      {next && (
        <button
          className={c.arrow}
          aria-label="Next period"
          disabled={end >= today}
          onClick={() => onEnd(next > today ? today : next)}
        >
          <Icon name="Right" />
        </button>
      )}
    </div>
  );
}

export function Range({ value, onChange }: IRangeProps) {
  return (
    <div role="group" aria-label="Period" className={c.range}>
      {(Object.keys(periods) as TPeriod[]).map((key) => (
        <button
          key={key}
          type="button"
          className={c.choice}
          aria-pressed={key === value}
          onClick={() => onChange(key)}
        >
          {key}
        </button>
      ))}
    </div>
  );
}

export function Trend({
  points,
  start,
  end,
  metric,
  unit,
  compact,
  picked,
  includeGoal,
  onInspect,
  goal,
  gapDays,
  bars,
  plotHeight = 144,
  precision = 1,
}: ITrendProps) {
  if (!points.length) return compact ? null : <p className={c.readout}>No records in this period.</p>;
  const index = points.findIndex((p) => p.date === picked);
  const position = index < 0 ? points.length - 1 : index;
  const current = points[position];
  const span = differenceInDays(end, start);
  const width = compact ? 300 : 248;
  const height = compact ? 56 : plotHeight;
  let low = includeGoal && goal != null ? goal : points[0].value;
  let high = low;
  for (const point of points) {
    low = Math.min(low, point.value, point.mean ?? point.value);
    high = Math.max(high, point.value, point.mean ?? point.value);
  }
  const { min, max, ticks } = trendTicks(low, high, !!bars, precision);
  const y = (v: number) => height - ((v - min) / (max - min)) * height;
  const coords = points.map((p) => ({
    x: bars
      ? (width * (differenceInDays(p.date, start) + 0.5)) / (span + 1)
      : span
        ? (width * differenceInDays(p.date, start)) / span
        : width / 2,
    y: y(p.mean ?? p.value),
    raw: y(p.value),
  }));
  const path = coords
    .map(
      ({ x, y }, i) =>
        (i === 0 || (gapDays && differenceInDays(points[i].date, points[i - 1].date) > 1) ? "M" : "L") +
        x +
        " " +
        y,
    )
    .join(" ");
  const select = (i: number) => {
    const date = points[Math.min(points.length - 1, Math.max(i, 0))].date;
    if (picked !== date) onInspect?.(date);
  };
  const inspect = (event: PointerEvent<SVGSVGElement>) => {
    if (compact || (event.type === "pointermove" && !event.buttons)) return;
    if (event.type === "pointerdown") event.currentTarget.setPointerCapture?.(event.pointerId);
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) * 309) / box.width - 5;
    select(coords.reduce((best, p, i) => (Math.abs(p.x - x) < Math.abs(coords[best].x - x) ? i : best), 0));
  };
  const display = (amount: number) =>
    unit === "s" && amount > 0
      ? formatDuration(amount)
      : String(Number(amount.toFixed(precision))) + " " + unit;
  const readout =
    formatFullDate(current.date) +
    " · " +
    display(current.value) +
    (current.mean === undefined ? "" : " · Trend " + current.mean.toFixed(precision) + " " + unit);
  return (
    <>
      <svg
        viewBox={compact ? "-4 -6 308 68" : "-5 -12 309 " + (height + 46)}
        className={compact ? c.mini : c.plot}
        role={compact ? "img" : "slider"}
        aria-label={metric + " (" + unit + ")"}
        tabIndex={compact ? undefined : 0}
        aria-valuemin={compact ? undefined : 1}
        aria-valuemax={compact ? undefined : points.length}
        aria-valuenow={compact ? undefined : position + 1}
        aria-valuetext={compact ? undefined : readout}
        onKeyDown={(event) => {
          if (event.key === "Home" || event.key === "End") {
            event.preventDefault();
            select(event.key === "Home" ? 0 : points.length - 1);
          }
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            select(position + (event.key === "ArrowLeft" ? -1 : 1));
          }
        }}
        onPointerDown={inspect}
        onPointerMove={inspect}
      >
        {!compact &&
          ticks.map((tick) => (
            <g key={tick}>
              <line x2={width} y1={y(tick)} y2={y(tick)} className={c.grid} />
              <text x="302" y={y(tick) + 4} textAnchor="end" className={c.text}>
                {Number(tick.toFixed(precision))}
              </text>
            </g>
          ))}
        {!compact && goal != null && goal >= min && goal <= max && (
          <line className={c.goal} x2={width} y1={y(goal)} y2={y(goal)} />
        )}
        {!compact && picked && index >= 0 && (
          <line className={c.guide} x1={coords[position].x} x2={coords[position].x} y2={height} />
        )}
        {!bars && <path d={path} className={compact ? c.miniLine : c.line} strokeWidth={compact ? 2.5 : 2} />}
        {coords.map(({ x, raw }, i) => {
          if (compact)
            return i === coords.length - 1 ? (
              <circle key={i} cx={x} cy={coords[i].y} r={4} fill="currentColor" />
            ) : null;
          if (bars) {
            const size = Math.min(20, (width / (span + 1)) * 0.7);
            return (
              <rect
                key={i}
                x={x - size / 2}
                y={raw}
                width={size}
                height={height - raw}
                className={i === position ? c.selected : c.dot}
              />
            );
          }
          if (!gapDays && i !== position && i % Math.ceil(points.length / 250)) return null;
          return (
            <circle
              key={i}
              cx={x}
              cy={raw}
              r={i === position ? 4 : 2}
              className={i === position ? c.selected : c.dot}
            />
          );
        })}
        {!compact && (
          <g className={c.text}>
            {dateTicks(start, end).map(({ date, ratio }) => (
              <text
                key={date}
                y={height + 21}
                x={Math.max(16, Math.min(width - 16, width * ratio))}
                textAnchor="middle"
              >
                {formatShortDate(date)}
              </text>
            ))}
          </g>
        )}
      </svg>
      {!compact && <output className={c.readout}>{readout}</output>}
    </>
  );
}
