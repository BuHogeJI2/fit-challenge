import { Icon } from "../ui/icon";
import { Link } from "wouter";
import { addDays, formatDateRange, formatDateInContext, getWeekStart } from "../../lib/dates";
import { appHref, getAppPath, rememberView } from "../../lib/navigation";
import { getTrainingTitle } from "../../lib/stats";
import { formatDuration } from "../../lib/numbers";
import type { TTraining, TSet } from "../../lib/db";
import { Button } from "../ui";
import { exercisesScreenClasses as c } from "./exercises-screen.styles";
import type { IHistoryProps } from "./exercises-screen.types";

export function TrainingHistory({ today, trainings, exercises, sets, limit, more }: IHistoryProps) {
  const weeks = new Map<string, TTraining[]>();
  const byTraining = new Map<string, TSet[]>();
  for (const set of sets) {
    const rows = byTraining.get(set.trainingId) ?? [];
    rows.push(set);
    byTraining.set(set.trainingId, rows);
  }
  for (const row of [...trainings].sort(
    (a, b) =>
      b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id),
  )) {
    const start = getWeekStart(row.date);
    const group = weeks.get(start) ?? [];
    group.push(row);
    weeks.set(start, group);
  }
  if (!weeks.size)
    return (
      <p className={c.empty}>
        {exercises.length ? "No training logged yet." : "Create your first exercise to log a set."}
      </p>
    );
  const current = getWeekStart(today);
  function session(training: TTraining) {
    const rows = byTraining.get(training.id) ?? [];
    const duration = training.durationSeconds ?? (rows.length === 1 ? rows[0].durationSeconds : undefined);
    const total = new Set(rows.map((s) => s.exerciseId)).size;
    const label = duration
      ? formatDuration(duration)
      : !total
        ? "No entries yet"
        : total > 1
          ? total + " exercises"
          : rows.length + (rows.length === 1 ? " entry" : " sets");
    return (
      <li key={training.id}>
        <Link
          className={c.row}
          href={appHref("/trainings/" + training.id, { from: getAppPath() })}
          onClick={() => rememberView()}
        >
          <span className={c.rowText}>
            <strong className={c.name}>{getTrainingTitle(training, rows, exercises)}</strong>
            <span className={c.last}>
              {formatDateInContext(training.date, today)} · {label}
            </span>
          </span>
          <span aria-hidden>
            <Icon name="Right" />
          </span>
        </Link>
      </li>
    );
  }
  return (
    <>
      {[...weeks].slice(0, limit).map(([start, items]) => {
        const count = items.filter((t) => byTraining.has(t.id)).length;
        const title =
          start === current
            ? "This week"
            : start === addDays(current, -7)
              ? "Last week"
              : formatDateRange(start, addDays(start, 6), today);
        return (
          <section key={start}>
            <div className={c.libraryHead}>
              <Link className={c.trainingLink} href={appHref("/exercises", { view: "week", week: start })}>
                <strong>
                  {title} <Icon name="Right" />
                </strong>
              </Link>
              <span className={c.last}>
                {count} {count === 1 ? "session" : "sessions"}
              </span>
            </div>
            <ol className={c.history} aria-label={title}>
              {items.map(session)}
            </ol>
          </section>
        );
      })}
      {weeks.size > limit && (
        <Button variant="quiet" onClick={more}>
          Show older weeks
        </Button>
      )}
    </>
  );
}
