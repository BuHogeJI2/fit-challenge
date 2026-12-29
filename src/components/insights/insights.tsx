import { DateInput } from "../ui/date-input";
import { useLiveQuery } from "dexie-react-hooks";
import { Link } from "wouter";
import { getSettings, listTrainings, listSets, listExercises, listWeightEntries, db } from "../../lib/db";
import { addDays, formatDateRange, formatShortDate, parseDateKey, useToday } from "../../lib/dates";
import { appHref, navigateApp, useAppSearch, getAppPath } from "../../lib/navigation";
import { displayAmount } from "../../lib/nutrition/nutrients";
import {
  calendarBounds,
  compareKnown,
  nutritionPeriod,
  periodOverview,
  breakdown,
} from "../../lib/stats/overview";
import { startOfPeriod, readPeriod } from "../../lib/stats/trend";
import { MacroShares } from "../food-journal";
import { Button } from "../ui";
import { Range, Trend } from "../charts/trend";
import { insightsClasses as c } from "./insights.styles";
import type { ICompareProps } from "./insights.types";

const usePeriodSearch = () => {
  const today = useToday();
  const params = new URLSearchParams(useAppSearch());
  const raw = params.get("until");
  const end = raw && parseDateKey(raw) && raw <= today ? raw : today;
  const set = (key: string, value: string | null) =>
    navigateApp(appHref(getAppPath().split("?")[0], { ...Object.fromEntries(params), [key]: value }), {
      replace: true,
    });
  return { end, params, today, set };
};

export function NutritionProgress() {
  const { params, today, end, set } = usePeriodSearch();
  const period = readPeriod(params.get("range"));
  const logs = useLiveQuery(() => db.foodLog.orderBy("date").toArray(), []);
  const settings = useLiveQuery(getSettings, []);
  if (!logs || !settings) return <p>Loading food…</p>;
  const start = startOfPeriod(period, end, logs[0]?.date ?? end);
  const target = settings.proteinGoal;
  const { points, days, energyDays, meanKcal, meanProtein, totals, shares, reached, coverage } =
    nutritionPeriod(logs, target, start, end);
  return (
    <section className={c.stack}>
      <Range value={period} onChange={(value) => set("range", value)} />
      <div className={c.row}>
        <strong>{formatDateRange(start, end, today)}</strong>
        <DateInput
          type="date"
          aria-label="Period end"
          className={c.control}
          max={today}
          value={end}
          onChange={(e) => set("until", e.target.value)}
        />
      </div>
      <p className={c.small}>
        {days.length} of {coverage} days logged · coverage reflects records only
      </p>
      {days.length ? (
        <>
          <div className={c.panel}>
            <h2 className={c.title}>Macro energy</h2>
            {!shares && <strong className={c.stat}>{displayAmount(totals.kcal)} kcal</strong>}
            <MacroShares ring shares={shares} kcal={totals.kcal} />
            <p>
              {displayAmount(totals.protein)} g protein · {displayAmount(totals.carbs)} g carbs ·{" "}
              {displayAmount(totals.fat)} g fat
            </p>
            <p className={c.small}>
              Average {displayAmount(meanKcal)} kcal · {energyDays} known days
            </p>
          </div>
          <div className={c.panel}>
            <h2 className={c.title}>Logged protein</h2>
            <strong className={c.stat}>{displayAmount(meanProtein)} g average</strong>
            <p className={c.small}>
              {points.length} known days · {days.length - points.length} partial
            </p>
            <Trend
              points={points}
              start={start}
              end={end}
              metric="Recorded protein"
              unit="g"
              goal={target}
              gapDays
              bars
              onInspect={(date) => set("selected", date)}
            />
            {target !== null && (
              <p>
                Current goal {target} g ·{" "}
                {points.length ? reached + " of " + points.length + " known days at goal" : "No known days"}
              </p>
            )}
            {points.length > 0 && (
              <Link
                className={c.link}
                href={
                  "/food?date=" +
                  (points.find((row) => row.date === params.get("selected")) ?? points.at(-1))!.date
                }
              >
                Review day ›
              </Link>
            )}
          </div>
        </>
      ) : (
        <Link className={c.link} href={"/food?date=" + end}>
          Nothing recorded · Open journal ›
        </Link>
      )}
    </section>
  );
}

function Comparison({ name, value, previous, unit, detail }: ICompareProps) {
  const change = compareKnown(value, previous);
  return (
    <div className={c.measure}>
      <div>
        <h3 className={c.title}>{name}</h3>
        <span className={c.small}>{detail}</span>
      </div>
      <div className={c.right}>
        <strong>
          {displayAmount(value)} {unit}
        </strong>
        <p className={c.small}>
          Prior {displayAmount(previous)} {unit}
          {change !== null && " · " + (change > 0 ? "+" : "") + displayAmount(change)}
        </p>
      </div>
    </div>
  );
}

export function Overview() {
  const { params, today, end, set } = usePeriodSearch();
  const weights = useLiveQuery(listWeightEntries, []);
  const sets = useLiveQuery(listSets, []);
  const logs = useLiveQuery(() => db.foodLog.toArray(), []);
  const exercises = useLiveQuery(listExercises, []);
  const trainings = useLiveQuery(listTrainings, []);
  const settings = useLiveQuery(getSettings, []);
  if (!weights || !sets || !logs || !settings || !trainings || !exercises) return <p>Loading periods…</p>;
  const unit = params.get("period") === "month" ? "month" : "week";
  const current = calendarBounds(end, today, unit);
  const previous = calendarBounds(end, today, unit, -1);
  const range = (bounds: typeof current) => formatDateRange(bounds.start, bounds.end, today);
  const summarize = (bounds: typeof current) =>
    periodOverview(weights, logs, sets, bounds.start, bounds.end, settings.proteinGoal);
  const a = summarize(current);
  const b = summarize(previous);
  const compare = (key: "meanKcal" | "meanProtein", days: number, old: number) => ({
    value: a.food[key],
    previous: b.food[key],
    detail: days + "/" + current.length + " days · prior " + old + "/" + previous.length,
  });
  const grouped = params.get("by") === "group";
  const items = breakdown(sets, exercises, current.start, current.end, grouped);
  return (
    <section className={c.stack}>
      <Link href="/progress/exercises" className={c.link}>
        ‹ Exercise progress
      </Link>
      <h2 className={c.heading}>Weekly overview</h2>
      <div className={c.grid}>
        {(["week", "month"] as const).map((mode) => (
          <Button
            key={mode}
            variant={mode === unit ? "filled" : "outline"}
            aria-pressed={mode === unit}
            onClick={() => set("period", mode)}
          >
            {mode === "week" ? "Week" : "Month"}
          </Button>
        ))}
      </div>
      <div className={c.row}>
        <Button variant="outline" aria-label="Previous period" onClick={() => set("until", previous.start)}>
          ‹
        </Button>
        <DateInput
          className={c.control}
          type="date"
          aria-label="Compare period"
          max={today}
          value={end}
          onChange={(e) => set("until", e.target.value)}
        />
        <Button
          variant="outline"
          aria-label="Next period"
          disabled={current.end >= today}
          onClick={() => set("until", addDays(current.end, 1))}
        >
          ›
        </Button>
      </div>
      <div className={c.panel}>
        <h3 className={c.title}>
          {range(current)}
          {current.pending && " · partial"}
        </h3>
        <p className={c.small}>Compared with {range(previous)}</p>
        <Comparison
          name="Mean weight"
          value={a.meanKg}
          previous={b.meanKg}
          unit="kg"
          detail={a.measured + " weigh-ins · prior " + b.measured}
        />
        <Comparison
          name="Label energy"
          unit="kcal"
          {...compare("meanKcal", a.food.energyDays, b.food.energyDays)}
        />
        <Comparison
          name="Mean protein"
          unit="g"
          {...compare("meanProtein", a.food.points.length, b.food.points.length)}
        />
        <p className={c.small}>
          {a.food.days.length} food days · {a.food.days.length - a.food.points.length} with incomplete protein
        </p>
        <Comparison
          name="Training"
          unit="sessions"
          value={a.sessions}
          previous={b.sessions}
          detail={a.active + " active days · prior " + b.active}
        />
        <p className={c.small}>Averages include only recorded values. Coverage describes your log.</p>
      </div>
      <div className={c.panel}>
        <div className={c.row}>
          <h2 className={c.title}>Training totals</h2>
          <select
            className={c.control}
            aria-label="Training totals by"
            value={grouped ? "group" : "exercise"}
            onChange={(event) => set("by", event.target.value)}
          >
            <option value="exercise">Exercise</option>
            <option value="group">Group</option>
          </select>
        </div>
        {!items.length && <p>No sessions this period.</p>}
        {items.map((item) => (
          <div key={item.name + item.unit} className={c.measure}>
            <span>{item.name}</span>
            <strong>
              {displayAmount(item.value, 2)} {item.unit}
            </strong>
          </div>
        ))}
        {trainings
          .filter(
            (t) =>
              t.date >= current.start && t.date <= current.end && sets.some((row) => row.trainingId === t.id),
          )
          .map((training) => (
            <Link
              key={training.id}
              className={c.link}
              href={appHref("/trainings/" + training.id, { from: getAppPath() })}
            >
              {formatShortDate(training.date)} · {training.name ?? "Training"} ›
            </Link>
          ))}
      </div>
    </section>
  );
}
