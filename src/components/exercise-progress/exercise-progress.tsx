import { useProgressRange } from "../../lib/stats/use-progress-range";
import { Icon } from "../ui/icon";
import { Link } from "wouter";
import { formatDateInContext, addDays, parseDateKey } from "../../lib/dates";
import { appHref, getAppPath, navigateApp, useAppSearch } from "../../lib/navigation";
import { formatDuration } from "../../lib/numbers";
import { trainingDestinations } from "../../lib/stats";
import { exerciseRecords } from "../../lib/stats/records";
import { periods, startOfPeriod } from "../../lib/stats/trend";
import { PeriodNav, Range, Trend } from "../charts/trend";
import { exerciseProgressClasses as c } from "./exercise-progress.styles";
import type { IExerciseProgressProps } from "./exercise-progress.types";

export function ExerciseProgress({
  exercise,
  sets,
  today,
  trainings,
  allSets,
  exercises,
}: IExerciseProgressProps) {
  const params = new URLSearchParams(useAppSearch());
  const update = (key: string, value: string) => {
    params.delete("selected");
    params.set(key, value);
    navigateApp(appHref(getAppPath().split("?")[0], Object.fromEntries(params)), { replace: true });
  };
  const { period, selectRange, error } = useProgressRange("exerciseRange", params, (value) =>
    update("range", value),
  );
  const span = periods[period];
  const picked = params.get("selected");
  const rawEnd = params.get("until");
  const end = rawEnd && parseDateKey(rawEnd) && rawEnd <= today ? rawEnd : today;
  const first = sets.reduce((date, row) => (row.date < date ? row.date : date), end);
  const start = startOfPeriod(period, end, first);
  const { metric } = exercise;
  const activity = metric === "session";
  const monthly = params.get("bucket") === "month";
  const volume = metric === "reps_weight" && params.get("metric") === "volume";
  const result = exerciseRecords(metric, sets, start, end, monthly, volume);
  const { points, best, latest, unit, label, count, days, known, seconds } = result;
  const active = points.find((row) => row.date === picked) ?? points.at(-1);
  const date = (key: string) => formatDateInContext(key, today);
  const describe = (row: typeof latest) => {
    if (!row) return "—";
    if (metric === "time") return formatDuration(row.seconds!);
    if (metric === "reps_weight") return row.weightKg + " kg × " + row.reps;
    return row.reps + " reps";
  };
  const activeCount = sets.filter((s) => s.date === active?.date).length;
  const destinations = trainingDestinations(
    trainings.filter((t) => t.date === active?.date),
    allSets,
    exercises,
  );

  return (
    <section className={c.panel}>
      {activity ? (
        <div className={c.row}>
          <strong>
            {count} {count === 1 ? "visit" : "visits"} · {days} active {days === 1 ? "day" : "days"}
          </strong>
          <span>
            {known ? formatDuration(seconds) + " · " + known + "/" + count + " timed" : "Time not recorded"}
          </span>
        </div>
      ) : (
        <div className={c.row}>
          <div>
            <p className={c.label}>{metric === "reps_weight" ? "Heaviest set" : label} · latest</p>
            <p className={c.latest}>{describe(latest)}</p>
            {latest && date(latest.date)}
          </div>
          <div>
            <p className={c.label}>Personal best · all time</p>
            <strong className={c.best}>{describe(best)}</strong>
            {best && date(best.date)}
          </div>
        </div>
      )}
      <div className={c.row}>
        <strong>
          {label} · {unit}
        </strong>
        {metric === "reps_weight" && (
          <select
            className={c.choice}
            aria-label="Display metric"
            value={volume ? "volume" : "load"}
            onChange={(e) => update("metric", e.target.value)}
          >
            <option value="load">Max load</option>
            <option value="volume">Volume</option>
          </select>
        )}
        {activity && (
          <select
            aria-label="Group visits"
            className={c.choice}
            value={monthly ? "month" : "week"}
            onChange={(e) => update("bucket", e.target.value)}
          >
            <option value="week">Week</option>
            <option value="month">Month</option>
          </select>
        )}
      </div>
      <Range value={period} onChange={selectRange} />
      {error && <p role="alert">{error}</p>}
      <PeriodNav
        start={start}
        end={end}
        today={today}
        previous={span ? addDays(start, -1) : undefined}
        next={span ? addDays(end, span) : undefined}
        onEnd={(until) => update("until", until)}
      />
      <Trend
        plotHeight={98}
        key={period + end + monthly + volume}
        points={points}
        metric={label}
        unit={unit}
        start={start}
        end={end}
        bars={activity || volume}
        precision={metric === "reps_weight" ? 2 : 0}
        picked={picked}
        onInspect={(date) => update("selected", date)}
      />
      {activity && (
        <p className={c.label}>Calendar {monthly ? "months" : "weeks"} · boundary periods clipped to dates</p>
      )}
      {!!count && !activity && (
        <p className={c.label}>
          {days} {days === 1 ? "day" : "days"} · {count} {count === 1 ? "set" : "sets"} ·{" "}
          {metric === "time"
            ? formatDuration(result.total) + " total"
            : metric === "reps"
              ? result.total + " reps"
              : volume
                ? result.total + " kg × reps"
                : "Daily " + label.toLowerCase()}
        </p>
      )}
      {active && !activity && (
        <div className={c.row}>
          <strong>{date(active.date)}</strong>
          <span>
            {active.ids.length} {active.ids.length === 1 ? "session" : "sessions"} ·{" "}
            {activeCount} {activeCount === 1 ? "set" : "sets"}
          </span>
        </div>
      )}
      {active?.ids.map((id) => {
        const destination = destinations.find((item) => item.training.id === id);
        if (!destination) return null;
        const { training, title, detail } = destination;
        return (
          <Link
            className={c.training}
            key={id}
            aria-label={[title, date(training.date), detail].filter(Boolean).join(" · ")}
            href={appHref("/trainings/" + id, { from: getAppPath() })}
          >
            <span>
              {title}{activity && " · " + date(training.date)}
              <span className={c.detail}>{detail}</span>
            </span>
            <Icon name="Right" />
          </Link>
        );
      })}
    </section>
  );
}
