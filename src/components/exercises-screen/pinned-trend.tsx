import { Icon } from "../ui/icon";
import { Link } from "wouter";
import type { TSet } from "../../lib/db";
import { formatDuration } from "../../lib/numbers";
import { appHref, rememberView } from "../../lib/navigation";
import { exerciseRecords } from "../../lib/stats/records";
import { Trend } from "../charts/trend";
import { exercisesScreenClasses as c } from "./exercises-screen.styles";
import type { IExerciseRowProps } from "./exercises-screen.types";

export function PinnedTrend({ exercise, sets, todayKey, returnTo }: IExerciseRowProps) {
  const { metric } = exercise;
  const rows = sets.filter((s) => s.exerciseId === exercise.id);
  const { points, best, latest, label, unit } = exerciseRecords(metric, rows, "", todayKey);
  const recent = points.slice(-12);
  const describe = (row: TSet) => {
    if (metric === "session") {
      const count = rows.filter((r) => r.date === row.date).length;
      return count === 1 ? "1 visit" : count + " visits";
    }
    if (metric === "time") return formatDuration(row.seconds!);
    return metric === "reps" ? row.reps + " reps" : row.weightKg + " kg × " + row.reps;
  };
  return (
    <Link
      className={c.pinTrend}
      href={appHref("/exercises/" + exercise.id, { from: returnTo })}
      onClick={() => rememberView(returnTo)}
    >
      <span className={c.rowText}>
        <strong className={c.name}>{exercise.name}</strong>
        {latest ? (
          <>
            <strong className={c.latest}>
              <span className={c.visuallyHidden}>Latest </span>
              {describe(latest)}
            </strong>
            <span className={c.last}>
              {metric === "session" ? "Latest day · weekly trend" : "Best " + describe(best)}
            </span>
          </>
        ) : (
          <span className={c.last}>No records yet</span>
        )}
      </span>
      <span>
        {recent.length > 0 && (
          <Trend
            compact
            points={recent}
            start={recent[0].date}
            end={recent.at(-1)!.date}
            unit={unit}
            metric={label}
          />
        )}
      </span>
      <span className={c.chevron}>
        <Icon name="Right" />
      </span>
    </Link>
  );
}
