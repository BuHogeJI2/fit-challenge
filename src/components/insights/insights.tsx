import { useState } from "react";
import { Sheet } from "../ui";
import { Loading } from "../ui/loading";
import { useProgressRange } from "../../lib/stats/use-progress-range";
import { Icon } from "../ui/icon";
import { readSchedule } from "../../lib/db/food-days.repo";
import { DailyPlot } from "./daily-plot";
import { useLiveQuery } from "dexie-react-hooks";
import { Link } from "wouter";
import { getSettings, listTrainings, listSets, listExercises, listWeightEntries, db } from "../../lib/db";
import {
  formatFullDate,
  addDays,
  formatDateRange,
  formatShortDate,
  parseDateKey,
  useToday,
} from "../../lib/dates";
import {
  getReturnPath,
  useRestoreView,
  appHref,
  navigateApp,
  useAppSearch,
  getAppPath,
} from "../../lib/navigation";
import { macroEnergy, displayAmount } from "../../lib/nutrition/nutrients";
import {
  calendarBounds,
  compareKnown,
  nutritionPeriod,
  periodOverview,
  breakdown,
} from "../../lib/stats/overview";
import { periods, startOfPeriod } from "../../lib/stats/trend";
import { MacroShares } from "../food-journal";
import { Button, SegmentedControl } from "../ui";
import { Range, PeriodNav } from "../charts/trend";
import { insightsClasses as c } from "./insights.styles";
import type { ICompareProps } from "./insights.types";

const usePeriodSearch = () => {
  const today = useToday();
  const params = new URLSearchParams(useAppSearch());
  const raw = params.get("until");
  const end = raw && parseDateKey(raw) && raw <= today ? raw : today;
  const set = (key: string, value: string | null) =>
    navigateApp(
      appHref(getAppPath().split("?")[0], {
        ...Object.fromEntries(params),
        ...(key === "until" || key === "range" || key === "period" ? { selected: null } : {}),
        [key]: value,
      }),
      {
        replace: true,
      },
    );
  return { end, params, today, set };
};

function useDayFilter(today: string, params: URLSearchParams) {
  const flags = useLiveQuery(readSchedule, []);
  return flags && { today, ...flags, all: params.get("days") === "all" };
}

function DayFilter({ all, onChange }: { all: boolean; onChange: (all: boolean) => void }) {
  return (
    <SegmentedControl
      label="Nutrition days"
      value={all ? "all" : "full"}
      options={[
        { label: "Full days", value: "full" },
        { label: "All logged", value: "all" },
      ]}
      onChange={(v) => onChange(v === "all")}
    />
  );
}

export function NutritionProgress() {
  const { params, today, end, set } = usePeriodSearch();
  const filter = useDayFilter(today, params);
  const { period, selectRange, error, settings } = useProgressRange("nutritionRange", params, (value) =>
    set("range", value),
  );
  const [info, explain] = useState(false);
  const logs = useLiveQuery(() => db.foodLog.orderBy("date").toArray(), []);
  useRestoreView(getAppPath(), !!logs && !!settings);
  if (!filter || !logs || !settings) return <Loading label="nutrition progress" />;
  const start = startOfPeriod(period, end, logs[0]?.date ?? end);
  const target = settings.proteinGoal;
  const {
    totals,
    shares,
    points,
    energy,
    days,
    energyDays,
    proteinDays,
    carbDays,
    fatDays,
    meanKcal,
    meanProtein,
    reached,
    coverage,
  } = nutritionPeriod(logs, target, start, end, filter);
  const included = days.filter((d) => d.eligible).length;
  const counts = [
    [included, included === 1 ? "day included" : "days included"],
    [days.filter((d) => d.status === "Incomplete").length, "marked"],
    [days.filter((d) => d.status === "In progress").length, "in progress"],
    [coverage - days.length, "empty"],
  ]
    .filter(([n]) => n)
    .map(([count, label]) => count + " " + label);
  const span = periods[period];
  const selected = selectedDay(params, start, end, days.at(-1)?.date ?? end);
  const day = days.find((d) => d.date === selected);
  const inspect = { start, end, selected, onSelect: (date: string) => set("selected", date) };
  return (
    <section className={c.nutrition}>
      <Range value={period} onChange={selectRange} />
      {error && <p role="alert">{error}</p>}
      <PeriodNav
        label="Period end"
        start={start}
        end={end}
        today={today}
        previous={span ? addDays(start, -1) : undefined}
        next={span ? addDays(end, span) : undefined}
        onEnd={(date) => set("until", date)}
      />
      <DayFilter all={filter.all} onChange={(all) => set("days", all ? "all" : null)} />
      <div className={c.row}>
        <span className={c.small}>{counts.join(" · ")}</span>
        <Button variant="quiet" aria-label="Which days count" onClick={() => explain(true)}>
          ⓘ
        </Button>
      </div>
      <Sheet open={info} title="Which days count" onClose={() => explain(false)}>
        <strong>{counts.join(" · ")}</strong>
        <p>
          Full days counts past logs unless marked Incomplete. Today stays in progress. All logged includes
          both.
        </p>
        <p>Striped days are {filter.all ? "included" : "excluded"}. Empty days never count.</p>
        <p>
          Known calories on {energyDays} days · protein on {proteinDays} days. Each average includes known
          zeros and skips missing values.
        </p>
        <Button onClick={() => explain(false)}>Done</Button>
      </Sheet>
      {days.length ? (
        <>
          <div className={c.nutrient}>
            <div className={c.row}>
              <h2 className={c.title}>Protein</h2>
              <strong className={c.selected}>{displayAmount(meanProtein)} g avg</strong>
            </div>
            {target === null ? (
              <span className={c.small}>
                {proteinDays} {proteinDays === 1 ? "day" : "days"} counted
              </span>
            ) : (
              <p className={c.small}>
                Goal {target} g · {reached} of {proteinDays} known {proteinDays === 1 ? "day" : "days"} at
                goal
              </p>
            )}
            <DailyPlot
              {...inspect}
              series={[{ name: "Protein", unit: "g", points, goal: target, bars: true }]}
            />
          </div>
          <div className={c.nutrient}>
            <div className={c.row}>
              <h2 className={c.title}>Calories</h2>
              <strong className={c.selected}>{displayAmount(meanKcal, 0)} kcal avg</strong>
            </div>
            <span className={c.small}>
              {energyDays} {energyDays === 1 ? "day" : "days"} counted · label energy
            </span>
            <DailyPlot
              {...inspect}
              series={[{ name: "Label energy", unit: "kcal", points: energy, bars: true, energy: true }]}
            />
          </div>
          {(!energyDays || !proteinDays) && (
            <p className={c.small}>— No eligible days with complete values for this metric.</p>
          )}
          <span className={c.small}>Striped days {filter.all ? "included" : "excluded"}</span>
          <Link className={c.review} href={"/food?date=" + selected}>
            {formatFullDate(selected)} · {day?.status ?? "No entries"} <Icon name="Right" />
            {day && (
              <span className={c.small}>
                {displayAmount(day.knownKcal)} kcal{day.kcal === null ? " (partial)" : ""} ·{" "}
                {displayAmount(day.knownProtein)} g protein{day.protein === null ? " (partial)" : ""}
              </span>
            )}
          </Link>
          <div className={c.panel}>
            <div className={c.row}>
              <h2 className={c.title}>Macro energy</h2>
              <strong>{formatShortDate(selected)}</strong>
            </div>
            {day ? (
              <>
                <MacroShares shares={macroEnergy(day)} kcal={day.kcal} />
                <p>
                  {displayAmount(day.protein)} g protein · {displayAmount(day.carbs)} g carbs ·{" "}
                  {displayAmount(day.fat)} g fat
                </p>
              </>
            ) : (
              <p>No food logged this day.</p>
            )}
            <p className={c.small}>
              Known days in period · Protein {proteinDays} · Carbs {carbDays} · Fat {fatDays}
            </p>
            <details>
              <summary className={c.summary}>All logged totals and shares</summary>
              <p>
                {displayAmount(totals.kcal)} kcal · {displayAmount(totals.protein)} g protein ·{" "}
                {displayAmount(totals.carbs)} g carbs · {displayAmount(totals.fat)} g fat
              </p>
              <MacroShares ring shares={shares} kcal={totals.kcal} />
            </details>
          </div>
        </>
      ) : (
        <Link className={c.link} href={"/food?date=" + end}>
          Nothing recorded · Open journal <Icon name="Right" />
        </Link>
      )}
    </section>
  );
}

function selectedDay(params: URLSearchParams, start: string, end: string, fallback: string) {
  const day = params.get("selected");
  return day && parseDateKey(day) && day >= start && day <= end ? day : fallback;
}

function Comparison({ name, value, previous, unit, detail }: ICompareProps) {
  const change = compareKnown(value, previous);
  const unitFor = (count: number | null) =>
    unit === "sessions" && count !== null && Math.abs(count) === 1 ? "session" : unit;
  return (
    <div className={c.measure}>
      <div>
        <h3 className={c.title}>{name}</h3>
        <span className={c.small}>{detail}</span>
      </div>
      <div className={c.right}>
        <strong>
          {displayAmount(value)} {unitFor(value)}
        </strong>
        <p className={c.small}>
          {previous === null ? "No prior log" : "Prior " + displayAmount(previous) + " " + unitFor(previous)}
          {change !== null && " · " + (change > 0 ? "+" : "") + displayAmount(change) + " " + unitFor(change)}
        </p>
      </div>
    </div>
  );
}

export function Overview() {
  const { params, today, end, set } = usePeriodSearch();
  const filter = useDayFilter(today, params);
  const weights = useLiveQuery(listWeightEntries, []);
  const sets = useLiveQuery(listSets, []);
  const logs = useLiveQuery(() => db.foodLog.toArray(), []);
  const exercises = useLiveQuery(listExercises, []);
  const trainings = useLiveQuery(listTrainings, []);
  const settings = useLiveQuery(getSettings, []);
  useRestoreView(getAppPath(), !!(weights && sets && logs && settings && trainings && exercises));
  if (!filter || !weights || !sets || !logs || !settings || !trainings || !exercises)
    return <Loading label="periods" />;
  const choice = params.get("period");
  const unit = choice === "month" || choice === "4w" ? choice : "week";
  const from = getReturnPath(params.toString(), "/progress/exercises");
  const origin = from.startsWith("/weight")
    ? "Weight"
    : from.startsWith("/progress/nutrition")
      ? "Nutrition"
      : "Exercises";
  const current = calendarBounds(end, today, unit);
  const previous = calendarBounds(end, today, unit, -1);
  const range = (bounds: typeof current) => formatDateRange(bounds.start, bounds.end, today);
  const summarize = (bounds: typeof current) =>
    periodOverview(weights, logs, sets, bounds.start, bounds.end, settings.proteinGoal, filter);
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
      <Link href={from} className={c.link} aria-label={"Back to " + origin}>
        <Icon name="Left" /> {origin}
      </Link>
      <h2 className={c.heading}>Weekly overview</h2>
      <div className={c.grid}>
        {(["week", "4w", "month"] as const).map((mode) => (
          <Button
            size="sm"
            key={mode}
            variant={mode === unit ? "filled" : "outline"}
            aria-pressed={mode === unit}
            onClick={() => set("period", mode)}
          >
            {mode === "week" ? "Week" : mode === "4w" ? "4 weeks" : "Month"}
          </Button>
        ))}
      </div>
      <PeriodNav
        start={current.start}
        end={current.end}
        today={today}
        previous={previous.end}
        next={current.pending ? undefined : addDays(current.end, unit === "4w" ? 28 : 1)}
        label="Compare period"
        onEnd={(date) => set("until", date)}
      />
      <DayFilter all={filter.all} onChange={(all) => set("days", all ? "all" : null)} />
      <div className={c.panel}>
        <p className={c.small}>
          {current.pending && "Partial period · "}Compared with {range(previous)}
        </p>
        <Comparison
          name="Mean weight"
          value={a.meanKg}
          previous={b.meanKg}
          unit="kg"
          detail={a.measured + "/" + current.length + " days · prior " + b.measured + "/" + previous.length}
        />
        <Comparison
          name="Label energy"
          unit="kcal"
          {...compare("meanKcal", a.food.energyDays, b.food.energyDays)}
        />
        <Comparison
          name="Mean protein"
          unit="g"
          {...compare("meanProtein", a.food.proteinDays, b.food.proteinDays)}
        />
        <p className={c.small}>
          {a.food.days.length} food {a.food.days.length === 1 ? "day" : "days"} ·{" "}
          {a.food.days.filter((d) => d.protein === null).length} with incomplete protein
        </p>
        <Comparison
          name="Training"
          unit="sessions"
          value={a.sessions}
          previous={b.sessions}
          detail={
            a.active + "/" + current.length + " active days · prior " + b.active + "/" + previous.length
          }
        />
        <p className={c.small}>Averages include only recorded values. Coverage describes your log.</p>
      </div>
      <div className={c.panel}>
        <h2 className={c.title}>Compare trends</h2>
        <DailyPlot
          start={current.start}
          end={current.end}
          selected={selectedDay(params, current.start, current.end, current.end)}
          onSelect={(date) => set("selected", date)}
          series={[
            { name: "Weight", unit: "kg", points: a.weight },
            { name: "Energy", unit: "kcal", points: a.food.energy, energy: true },
            { name: "Protein", unit: "g", points: a.food.points },
            { name: "Training", unit: "sessions", points: a.training, markers: true },
          ]}
        />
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
              {formatShortDate(training.date)} · {training.name ?? "Training"} <Icon name="Right" />
            </Link>
          ))}
      </div>
    </section>
  );
}
