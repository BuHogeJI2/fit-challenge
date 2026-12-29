import { DateInput } from "../ui/date-input";
import { useState } from "react";
import { formatDateRange, formatDateInContext, parseDateKey } from "../../lib/dates";
import { formatSignedWeightValue, formatWeightValue } from "../../lib/numbers";
import { readPeriod, weightTrend } from "../../lib/stats/trend";
import { Range, Trend } from "../charts/trend";
import { Button } from "../ui";
import { weightTrendClasses as c } from "./weight-trend.styles";
import type { IWeightTrendProps } from "./weight-trend.types";

export function WeightTrend({ entries, today, goal, params, update, edit, log }: IWeightTrendProps) {
  const period = readPeriod(params.get("range"));
  const until = params.get("until");
  const end = until && parseDateKey(until) && until <= today ? until : today;
  const { start, points, count, latest, mean, change } = weightTrend(entries, period, end);
  const [limit, setLimit] = useState(8);
  const [selected, setSelected] = useState("");
  const record = points.find((p) => p.date === selected)?.entry ?? points.at(-1)?.entry;
  const label = (date: string) => formatDateInContext(date, today);
  return (
    <section className={c.stack}>
      <div className={c.panel}>
        <div className={c.row}>
          <div>
            <p className={c.small}>Latest weight · {latest && label(latest.date)}</p>
            <p className={c.value}>
              {latest && formatWeightValue(latest.weightKg)} <span className={c.unit}>kg</span>
            </p>
          </div>
          <Button size="sm" variant="outline" onClick={log}>
            + Log weight
          </Button>
        </div>
        <p className={c.change}>
          {change == null ? "—" : formatSignedWeightValue(change) + " kg"} ·{" "}
          {formatDateRange(start, end, today)}
        </p>
        <Range value={period} onChange={(range) => update({ range })} />
        <Trend
          points={points}
          start={start}
          end={end}
          metric="Body weight"
          unit="kg"
          goal={goal}
          onInspect={setSelected}
        />
        <div className={c.row}>
          <span className={c.change}>7-day mean</span>
          <span className={c.small}>Dots · weigh-ins</span>
          {goal != null && <span className={c.small}>Goal {goal} kg</span>}
        </div>
        <div className={c.row}>
          <label className={c.small}>
            Through{" "}
            <DateInput
              className={c.control}
              type="date"
              max={today}
              value={end}
              onChange={(event) => update({ until: event.target.value || null })}
            />
          </label>
          {record && (
            <Button variant="quiet" onClick={() => edit(record)}>
              Edit {label(record.date)}
            </Button>
          )}
        </div>
      </div>
      <dl className={c.metrics}>
        <div>
          <dt className={c.small}>Period average</dt>
          <dd className={c.stat}>{mean == null ? "—" : mean.toFixed(1) + " kg"}</dd>
        </div>
        <div>
          <dt className={c.small}>Measurements</dt>
          <dd className={c.stat}>{count}</dd>
        </div>
      </dl>
      {count > 0 && (
        <div>
          <h2 className={c.heading}>Recent weigh-ins</h2>
          <div className={c.list}>
            {points
              .slice(-limit)
              .reverse()
              .map(({ entry }) => (
                <button
                  key={entry.id}
                  className={c.entry}
                  aria-label={`Edit ${label(entry.date)}, ${formatWeightValue(entry.weightKg)} kg`}
                  onClick={() => edit(entry)}
                >
                  <span>
                    {label(entry.date)}
                    <span className={c.note}>{entry.note}</span>
                  </span>
                  <strong>{formatWeightValue(entry.weightKg)} kg ›</strong>
                </button>
              ))}
          </div>
          {count > limit && (
            <Button variant="quiet" onClick={() => setLimit(limit + 25)}>
              Show more
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
