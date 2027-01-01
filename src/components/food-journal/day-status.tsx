import { useState } from "react";
import { BreakEditor } from "./break-editor";
import { formatFullDate, useToday } from "../../lib/dates";
import { saveSchedule } from "../../lib/db/food-days.repo";
import { dayMode, type TDayMode } from "../../lib/nutrition/day-status";
import { Button, Sheet } from "../ui";
import type { IDayStatusProps } from "./food-journal.types";
import { foodJournalClasses as c } from "./food-journal.styles";

const choices = [
  ["Automatic", "Count a logged day after it ends."],
  ["Incomplete", "Count this day only in All logged averages."],
  ["Not tracking", "Leave this day out of both averages."],
] as const;

export function DayStatus({ date, schedule, close }: IDayStatusProps) {
  const today = useToday();
  const [editor, edit] = useState<string>();
  const [original] = useState(schedule);
  const [mode, choose] = useState<TDayMode>(() => dayMode(date, original));
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);

  async function save() {
    if (busy) return;
    wait(true);
    fail("");
    try {
      if (mode !== dayMode(date, original)) await saveSchedule(original, { kind: "day", date, mode });
      close();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }

  if (editor !== undefined)
    return (
      <BreakEditor
        date={date}
        schedule={original}
        plan={original.breaks.find((row) => row.id === editor)}
        close={close}
        back={() => edit(undefined)}
      />
    );

  const plans = original.breaks
    .filter((row) => row.start > today || (row.start !== row.end && row.start <= date && date <= row.end))
    .sort((a, b) => a.start.localeCompare(b.start));

  return (
    <Sheet
      open
      title="Day status"
      dirty={false}
      onClose={() => {
        if (!busy) close();
      }}
    >
      <span className={c.small}>{formatFullDate(date)}</span>
      <fieldset className={c.modes} disabled={busy} aria-label="Nutrition tracking">
        {choices.map(([value, detail]) => (
          <label key={value} className={c.statusOption}>
            <input
              type="radio"
              name="tracking"
              value={value}
              checked={value === mode}
              className={c.radio}
              onChange={() => choose(value)}
            />
            <span>
              <strong>{value}</strong>
              <span className={c.help}>{detail}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <Button variant="outline" disabled={busy} onClick={() => edit("")}>
        Pause for multiple days
      </Button>
      {plans.map((row) => (
        <div key={row.id} className={c.row}>
          <span className={c.small}>
            {formatFullDate(row.start)} – {formatFullDate(row.end)}
          </span>
          <Button variant="quiet" disabled={busy} onClick={() => edit(row.id)}>
            Edit dates
          </Button>
        </div>
      ))}
      <p className={c.small}>
        Your entries stay in the journal. You can still add food while tracking is paused.
      </p>
      {error && (
        <p role="alert" className={c.error}>
          {error}
        </p>
      )}
      <Button disabled={busy} onClick={() => void save()}>
        Done
      </Button>
    </Sheet>
  );
}
