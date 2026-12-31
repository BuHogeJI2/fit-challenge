import { useProgressRange } from "../../lib/stats/use-progress-range";
import { Icon } from "../ui/icon";
import { useState } from "react";
import { addDays, formatDateInContext, parseDateKey } from "../../lib/dates";
import { formatSignedWeightValue, formatWeightValue } from "../../lib/numbers";
import { periods, weightTrend } from "../../lib/stats/trend";
import { PeriodNav, Range, Trend } from "../charts/trend";
import { Button } from "../ui";
import { weightTrendClasses as c } from "./weight-trend.styles";
import type { IWeightTrendProps } from "./weight-trend.types";

export function WeightTrend({ entries, today, goal, params, update, edit, log }: IWeightTrendProps) {
  const { period, selectRange, error } = useProgressRange("weightRange", params, (range) =>
    update({ range }),
  );
  const span = periods[period];
  const until = params.get("until");
  const end = until && parseDateKey(until) && until <= today ? until : today;
  const { start, points, count, latest, mean, change } = weightTrend(entries, period, end);
  const [limit, setLimit] = useState(8);
  const [selected, select] = useState("");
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
          {change == null ? "—" : formatSignedWeightValue(change) + " kg"} · Period change
        </p>
        <Range value={period} onChange={selectRange} />
        {error && <p role="alert">{error}</p>}
        <PeriodNav
          start={start}
          end={end}
          today={today}
          previous={span ? addDays(start, -1) : undefined}
          next={span ? addDays(end, span) : undefined}
          onEnd={(until) => update({ until })}
        />
        <Trend
          points={points}
          start={start}
          end={end}
          metric="Body weight"
          unit="kg"
          goal={goal}
          includeGoal={period === "All"}
          picked={selected}
          onInspect={select}
        />
        <div className={c.row}>
          <span className={c.change}>7-day mean</span>
          <span className={c.small}>Dots · weigh-ins</span>
          {goal != null && <span className={c.small}>Goal {goal} kg</span>}
        </div>
        <div className={c.row}>
          {count === 1 ? "1 weigh-in" : count + " weigh-ins"}
          {record && (
            <Button variant="quiet" onClick={() => edit(record)}>
              Edit {label(record.date)}
            </Button>
          )}
        </div>
      </div>
      <dl className={c.metrics}>
        <div className={c.pair}>
          <dt className={c.small}>Period average</dt>
          <dd className={c.stat}>{mean == null ? "—" : mean.toFixed(1) + " kg"}</dd>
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
                  <strong>
                    {formatWeightValue(entry.weightKg)} kg <Icon name="Right" />
                  </strong>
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
