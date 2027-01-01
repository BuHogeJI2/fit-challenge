import { useState } from "react";
import { saveSchedule } from "../../lib/db/food-days.repo";
import { scheduledBreak } from "../../lib/nutrition/day-status";
import { restartDate } from "../../lib/nutrition/breaks";
import { addDays, formatFullDate } from "../../lib/dates";
import { Button } from "../ui";
import { foodJournalClasses as c } from "./food-journal.styles";
import type { IFoodSummaryProps } from "./food-journal.types";

export function PausedToday({
  date,
  schedule,
  log,
  children,
}: IFoodSummaryProps & { children: React.ReactNode }) {
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const current = scheduledBreak(date, schedule);
  if (!current) return null;
  const restart = restartDate(date, schedule);
  async function resume() {
    if (!current || busy) return;
    wait(true);
    try {
      await saveSchedule(schedule, { kind: "resume", date, id: current.id });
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
      {error && (
        <span role="alert" className={c.error}>
          {error}
        </span>
      )}
      <div className={c.row}>
        <Button variant="outline" disabled={busy} onClick={() => void resume()}>
          Resume tracking
        </Button>
        <Button variant="quiet" onClick={log}>
          Add food
        </Button>
      </div>
    </section>
  );
}
