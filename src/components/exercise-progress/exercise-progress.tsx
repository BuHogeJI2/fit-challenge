import { DateInput } from "../ui/date-input";
import { Link } from "wouter";
import { useState } from "react";
import { formatDateInContext, formatDateRange, parseDateKey } from "../../lib/dates";
import { appHref, getAppPath, navigateApp, useAppSearch } from "../../lib/navigation";
import { formatDuration } from "../../lib/numbers";
import { exerciseRecords } from "../../lib/stats/records";
import { readPeriod, startOfPeriod } from "../../lib/stats/trend";
import { Range, Trend } from "../charts/trend";
import { exerciseProgressClasses as c } from "./exercise-progress.styles";
import type { IExerciseProgressProps } from "./exercise-progress.types";

export function ExerciseProgress({ exercise, sets, today, trainings }: IExerciseProgressProps) {
  const params = new URLSearchParams(useAppSearch());
  const period = readPeriod(params.get("range"), "3M");
  const [picked, pick] = useState("");
  const rawEnd = params.get("until");
  const end = rawEnd && parseDateKey(rawEnd) && rawEnd <= today ? rawEnd : today;
  const first = sets.reduce((date, row) => (row.date < date ? row.date : date), end);
  const start = startOfPeriod(period, end, first);
  const update = (key: string, value: string) => {
    params.set(key, value);
    navigateApp(appHref(getAppPath().split("?")[0], Object.fromEntries(params)), { replace: true });
    pick("");
  };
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
  return (
    <section className={c.panel}>
      {activity ? (
        <div className={c.row}>
          <strong>
            {count} visits · {days} active days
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
      <Range value={period} onChange={(value) => update("range", value)} />
      <div className={c.row}>
        {formatDateRange(start, end, today)}
        <DateInput
          aria-label="End of period"
          className={c.choice}
          type="date"
          value={end}
          max={today}
          onChange={(e) => update("until", e.target.value)}
        />
      </div>
      <Trend
        key={period + end + monthly + volume}
        points={points}
        metric={label}
        unit={unit}
        start={start}
        end={end}
        bars={activity || volume}
        precision={metric === "reps_weight" ? 2 : 0}
        onInspect={pick}
      />
      {activity && (
        <p className={c.label}>Calendar {monthly ? "months" : "weeks"} · boundary periods clipped to dates</p>
      )}
      {!!count && !activity && (
        <p className={c.label}>
          {days} days · {count} sets ·{" "}
          {metric === "time"
            ? formatDuration(result.total) + " total"
            : metric === "reps"
              ? result.total + " reps"
              : volume
                ? result.total + " kg × reps"
                : "Daily " + label.toLowerCase()}
        </p>
      )}
      {active?.ids.map((id) => (
        <Link className={c.training} key={id} href={appHref("/trainings/" + id, { from: getAppPath() })}>
          {trainings.find((row) => row.id === id)?.name ?? "Training"} ·{" "}
          {date(sets.find((set) => set.trainingId === id)!.date)} ›
        </Link>
      ))}
    </section>
  );
}
