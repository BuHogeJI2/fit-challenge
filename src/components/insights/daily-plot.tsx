import { useId } from "react";
import type { PointerEvent } from "react";
import { addDays, differenceInDays, formatFullDate, formatShortDate } from "../../lib/dates";
import { displayAmount } from "../../lib/nutrition/nutrients";
import { dateTicks } from "../../lib/stats/trend";
import { insightsClasses as c } from "./insights.styles";
import type { IDailyPlotProps } from "./insights.types";

const width = 300;
export function DailyPlot({ start, end, selected, onSelect, series, nutrition }: IDailyPlotProps) {
  const pattern = useId();
  const span = differenceInDays(end, start);
  const index = differenceInDays(selected, start);
  const x = (day: number) => ((day + 0.5) * width) / (span + 1);
  const select = (day: number) => onSelect(addDays(start, Math.min(span, Math.max(0, day))));
  const inspect = (event: PointerEvent<HTMLDivElement>) => {
    if (event.type === "pointermove" && !event.buttons) return;
    if (event.type === "pointerdown") event.currentTarget.setPointerCapture?.(event.pointerId);
    const rect = event.currentTarget.getBoundingClientRect();
    const day = Math.floor(((event.clientX - rect.left) * (span + 1)) / rect.width);
    if (day !== index) select(day);
  };
  const ticks =
    span === 6 ? Array.from({ length: 7 }, (_, i) => ({ date: addDays(start, i) })) : dateTicks(start, end);
  const rows = series.map((item) => {
    const point = item.points.find((p) => p.date === selected);
    const unit = item.markers && point?.value === 1 ? "session" : item.unit;
    const value = point ? displayAmount(point.value) + " " + unit + (point.partial ? " partial" : "") : "—";
    const included =
      nutrition && point && !point.partial && !point.paused && (!point.striped || nutrition.filter.all);
    const detail = nutrition
      ? " · " + nutrition.status + " · " + (included ? "counts in average" : "excluded from average")
      : "";
    return { ...item, value: value + detail };
  });
  const readout = [formatFullDate(selected), ...rows.map((row) => row.name + " " + row.value)].join(" · ");

  return (
    <div
      className={c.plot}
      role="slider"
      aria-label={rows.map((row) => row.name).join(", ") + " by day"}
      aria-valuemin={1}
      aria-valuemax={span + 1}
      aria-valuenow={index + 1}
      aria-valuetext={readout}
      tabIndex={0}
      onPointerDown={inspect}
      onPointerMove={inspect}
      onKeyDown={(event) => {
        const keys: Record<string, number> = {
          Home: 0,
          End: span,
          ArrowLeft: index - 1,
          ArrowRight: index + 1,
          ArrowUp: index + 1,
          ArrowDown: index - 1,
        };
        if (Object.hasOwn(keys, event.key)) {
          event.preventDefault();
          select(keys[event.key]);
        }
      }}
    >
      {rows.map(({ name, value, points, goal, bars, energy, markers }) => {
        const height = bars ? 60 : markers ? 18 : 40;
        const min = bars || !points.length ? 0 : points.reduce((lo, p) => Math.min(lo, p.value), Infinity);
        const max = points.reduce((hi, p) => Math.max(hi, p.value), goal ?? 0);
        const y = (v: number) =>
          markers || min === max
            ? bars
              ? height
              : height / 2
            : height - ((height - 5) * (v - min)) / (max - min);
        const size = Math.min(24, (width / (span + 1)) * 0.66);
        const coords = points
          .filter((p) => !p.paused || !nutrition || nutrition.filter.all)
          .map((point) => ({
            ...point,
            x: x(differenceInDays(point.date, start)),
            y: y(point.value),
          }));
        const positions = new Map(coords.map(point => [point.date, point.y]));
        const path = coords
          .map(
            (p, i) => (i && differenceInDays(p.date, coords[i - 1].date) === 1 ? "L" : "M") + p.x + " " + p.y,
          )
          .join(" ");
        return (
          <div key={name}>
            {!bars && (
              <div className={c.row}>
                <span>{name}</span>
                <strong>{value}</strong>
              </div>
            )}
            <svg aria-hidden className={energy ? c.energy : c.bars} viewBox={`0 -2 300 ${height + 6}`}>
              <defs>
                <pattern
                  id={pattern + name.replaceAll(" ", "")}
                  patternUnits="userSpaceOnUse"
                  width="5"
                  height="5"
                  patternTransform="rotate(45)"
                >
                  <rect width="2.5" height="5" fill="currentColor" />
                </pattern>
              </defs>
              <line x1={x(index)} x2={x(index)} y2={height} className={c.guide} />
              {!bars && !markers && <path d={path} fill="none" stroke="currentColor" strokeWidth="1.8" />}
              {coords.map((point) =>
                bars && point.value > 0 ? (
                  <rect
                    key={point.date}
                    x={point.x - size / 2}
                    y={point.y}
                    width={size}
                    height={height - point.y}
                    rx={Math.min(3, size / 3)}
                    fill={point.striped ? "url(#" + pattern + name.replaceAll(" ", "") + ")" : "currentColor"}
                    stroke={point.partial ? "currentColor" : "none"}
                    strokeDasharray="2 2"
                    opacity={point.date === selected ? 1 : 0.72}
                  />
                ) : (
                  <circle
                    key={point.date}
                    cx={point.x}
                    cy={point.y}
                    r={point.date === selected ? 3.5 : 2.2}
                    fill="currentColor"
                  />
                ),
              )}
              {nutrition?.pauses.map((date) => {
                const at = x(differenceInDays(date, start));
                const point = positions.get(date);
                const top = Math.max(0, (point ?? height) - 13);
                return size < 9 ? (
                  <rect
                    key={date}
                    x={at - size / 2}
                    y={height - 3}
                    width={Math.max(1, size)}
                    height="3"
                    className={c.pause}
                  />
                ) : (
                  <g key={date} transform={`translate(${at} ${top})`} className={c.pause}>
                    <rect x="-6" width="12" height="11" rx="3" opacity=".14" />
                    <path d="M-3 2h2v7h-2z M1 2h2v7H1z" />
                  </g>
                );
              })}
              {goal != null && <line className={c.goal} x2={width} y1={y(goal)} y2={y(goal)} />}
            </svg>
          </div>
        );
      })}
      <svg viewBox="0 0 300 18" aria-hidden>
        {ticks.map(({ date }) => (
          <text
            key={date}
            y="13"
            className={date === nutrition?.filter.today ? c.today : c.axis}
            textAnchor="middle"
            x={Math.max(17, Math.min(width - 17, x(differenceInDays(date, start))))}
          >
            {formatShortDate(date)}
          </text>
        ))}
      </svg>
      {series.length > 1 && <span className={c.small}>{formatFullDate(selected)}</span>}
    </div>
  );
}
