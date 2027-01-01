import { useState } from "react";
import { saveSchedule } from "../../lib/db/food-days.repo";
import { scheduledBreak } from "../../lib/nutrition/day-status";
import { restartDate } from "../../lib/nutrition/breaks";
import { addDays, formatFullDate, getDateKey } from "../../lib/dates";
import { BreakEditor } from "./break-editor";
import { Button, Sheet } from "../ui";
import { foodJournalClasses as c } from "./food-journal.styles";
import type { IFoodSummaryProps } from "./food-journal.types";

export function PausedToday({
  date,
  schedule,
  log,
  children,
}: IFoodSummaryProps & { children: React.ReactNode }) {
  const [review, show] = useState<{ schedule: typeof schedule; date: string; editing: boolean }>();
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const expected = review?.schedule ?? schedule;
  const current = scheduledBreak(review?.date ?? date, expected);
  if (!current) return null;
  const restart = restartDate(date, schedule);
  const close = () => {
    show(undefined);
    fail("");
  };

  async function resume() {
    if (!current || busy) return;
    wait(true);
    try {
      if ((review?.date ?? date) !== getDateKey(new Date()))
        throw Error("The date changed. Reopen this day.");
      await saveSchedule(expected, { kind: "resume", date, id: current.id });
      close();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }

  return (
    <section className={c.panel}>
      <div className={c.row}>
        <h2 className={c.title}>Nutrition</h2>
        <span className={c.paused}>Ⅱ Paused</span>
      </div>
      {children}
      <span className={c.small}>
        Tracking resumes {restart === addDays(date, 1) ? "tomorrow" : "on " + formatFullDate(restart)}.
      </span>
      {error && !review && (
        <span role="alert" className={c.error}>
          {error}
        </span>
      )}
      <div className={c.row}>
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => {
            if (current.start === current.end) void resume();
            else show({ schedule, date, editing: false });
          }}
        >
          Resume tracking
        </Button>
        <Button variant="quiet" onClick={log}>
          Add food
        </Button>
      </div>
      {review &&
        (review.editing ? (
          <BreakEditor
            date={review.date}
            schedule={expected}
            plan={current}
            close={close}
            back={() => show({ ...review, editing: false })}
          />
        ) : (
          <Sheet open title="Resume tracking?" dirty={false} onClose={() => !busy && close()}>
            <span className={c.small}>Today · {formatFullDate(review.date)}</span>
            <div className={c.panel}>
              <div className={c.row}>
                First day<strong>{formatFullDate(current.start)}</strong>
              </div>
              <div className={c.row}>
                Last day<strong>{formatFullDate(current.end)}</strong>
              </div>
              <div className={c.row}>
                Scheduled restart<strong>{formatFullDate(restartDate(review.date, expected))}</strong>
              </div>
            </div>
            <p className={c.help}>Resume from today. Earlier days and food entries stay unchanged.</p>
            {error && (
              <span role="alert" className={c.error}>
                {error}
              </span>
            )}
            <div className={c.footer}>
              <Button disabled={busy} onClick={() => void resume()}>
                Resume today
              </Button>
              <Button variant="outline" disabled={busy} onClick={() => show({ ...review, editing: true })}>
                Edit dates
              </Button>
              <Button variant="quiet" disabled={busy} onClick={close}>
                Keep break
              </Button>
            </div>
          </Sheet>
        ))}
    </section>
  );
}
