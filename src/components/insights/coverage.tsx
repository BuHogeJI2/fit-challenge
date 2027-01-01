import { useState } from "react";
import { formatFullDate, formatShortDate, addDays } from "../../lib/dates";
import { resolveDay } from "../../lib/nutrition/day-status";
import { Sheet, Button } from "../ui";
import type { ICoverageProps } from "./insights.types";
import { insightsClasses as c } from "./insights.styles";

export function Coverage({ report, filter, start, end }: ICoverageProps) {
  const [open, show] = useState(false);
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
  const dates = open && completed <= 31 ? Array.from({ length: completed }, (_, i) => addDays(start, i)) : [];
  return (
    <>
      <button className={c.coverage} onClick={() => show(true)} aria-haspopup="dialog">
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
          {groups.map(
            ([key, label, count]) =>
              count > 0 && (
                <div key={key} className={c.measure}>
                  <strong>
                    {label} · {count}
                  </strong>
                  <span className={c.small}>
                    {dates
                      .filter((d) => status(d) === key)
                      .map((d) => formatShortDate(d))
                      .join(", ")}
                  </span>
                </div>
              ),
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
