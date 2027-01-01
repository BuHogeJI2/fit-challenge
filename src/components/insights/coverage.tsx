import { useState } from "react";
import { formatFullDate, formatShortDate, addDays } from "../../lib/dates";
import { resolveDay } from "../../lib/nutrition/day-status";
import { Sheet, Button } from "../ui";
import type { ICoverageProps } from "./insights.types";
import { insightsClasses as c } from "./insights.styles";

export function Coverage({ report, filter, start, end }: ICoverageProps) {
  const [open, show] = useState(false);
  const [offset, setOffset] = useState(0);
  const counts = report.tracking;
  if (!counts) return null;
  const { completed, full, partial, paused, empty, limited, percent } = counts;
  const caption = completed ? full + " of " + completed + " · " + percent + "%" : "No completed days yet";
  const groups = [
    ["Included", "Full days", full],
    ["Incomplete", "Incomplete", partial],
    ["Not tracking", "Not tracking", paused],
    ["No data", "No data", empty],
  ] as const;
  const logged = new Set(report.days.map((d) => d.date));
  const status = (date: string) => resolveDay(date, filter.today, logged.has(date), filter);
  const last = Math.max(0, completed - offset);
  const first = Math.max(0, last - 31);
  const dates = open ? Array.from({ length: last - first }, (_, i) => addDays(start, first + i)) : [];
  const long = completed > 31;
  return (
    <>
      <button
        className={c.coverage}
        onClick={() => {
          setOffset(0);
          show(true);
        }}
        aria-haspopup="dialog"
      >
        <span className={c.row}>
          <strong>Tracking coverage</strong>
          <strong className={c.selected}>{caption} ⓘ</strong>
        </span>
        {!!completed && (
          <>
            <progress aria-label="Full days" className={c.meter} value={full} max={completed} />
            <span className={c.row}>
              {limited && <span className={c.limited}>Limited data</span>}
              <span className={c.small}>Completed days only</span>
            </span>
          </>
        )}
      </button>
      <Sheet open={open} title="Tracking coverage" onClose={() => show(false)}>
        <span className={c.small}>
          {formatFullDate(start)} – {formatFullDate(end)}
        </span>
        <div className={c.panel}>
          <div className={c.row}>
            <strong className={c.title}>{caption}</strong>
            {limited && <span className={c.limited}>Limited data</span>}
          </div>
          {completed > 0 && (
            <p>
              Only full days count towards coverage. Every completed date counts in the total, including
              breaks.
            </p>
          )}
          {long && dates.length > 0 && (
            <div className={c.row}>
              <Button variant="quiet" disabled={!first} onClick={() => setOffset(offset + 31)}>
                Earlier
              </Button>
              <span className={c.small}>
                {formatFullDate(dates[0])} – {formatFullDate(dates.at(-1)!)}
              </span>
              <Button variant="quiet" disabled={!offset} onClick={() => setOffset(offset - 31)}>
                Later
              </Button>
            </div>
          )}
          {groups.map(([key, label, count]) => {
            const matching = dates.filter((d) => status(d) === key);
            return (
              count > 0 && (
                <div key={key} className={c.measure}>
                  <strong>
                    {label} · {count}
                  </strong>
                  <span className={c.small}>
                    {matching.length ? matching.map(formatShortDate).join(", ") : "—"}
                  </span>
                </div>
              )
            );
          })}
          {long && (
            <span className={c.small}>Counts cover the entire period. Dates are shown 31 at a time.</span>
          )}
        </div>
        {start <= filter.today && filter.today <= end && (
          <span>Today · {status(filter.today)}. Coverage updates tomorrow.</span>
        )}
        <p className={c.small}>
          Full days counts completed logs. All logged also counts incomplete and in-progress days. Both
          averages skip pauses and unknown values. Known zeros count.
        </p>
        <Button onClick={() => show(false)}>Done</Button>
      </Sheet>
    </>
  );
}
