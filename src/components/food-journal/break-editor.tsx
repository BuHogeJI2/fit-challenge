import { useState } from "react";
import { addDays, differenceInDays, formatFullDate, getDateKey, useToday } from "../../lib/dates";
import { saveSchedule } from "../../lib/db/food-days.repo";
import { previewBreak, restartDate, validBounds } from "../../lib/nutrition/breaks";
import { Button, Field, Sheet } from "../ui";
import { foodJournalClasses as c } from "./food-journal.styles";
import type { IBreakEditorProps } from "./food-journal.types";

const presets = ["Today", "Today & tomorrow", "Custom dates"] as const;

export function BreakEditor({ date, schedule, plan, close, back }: IBreakEditorProps) {
  const today = useToday();
  const [preset, choose] = useState<(typeof presets)[number]>(
    plan || date !== today ? "Custom dates" : "Today & tomorrow",
  );
  const [first, setFirst] = useState(plan?.start ?? date);
  const [last, setLast] = useState(plan?.end ?? addDays(date, 1));
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");

  const custom = preset === "Custom dates";
  const start = custom ? first : today;
  const end = custom ? last : preset === "Today" ? today : addDays(today, 1);
  const valid = validBounds(start, end);
  const preview = previewBreak(schedule.breaks, start, end, plan?.id);
  const merging = preview.overlaps.length > 0;
  const count = valid ? differenceInDays(preview.end, preview.start) + 1 : 0;
  const span = count + (count === 1 ? " day" : " days");
  const exceptions = schedule.breaks
    .flatMap((row) => row.exceptions)
    .filter((d) => d >= preview.start && d <= preview.end);
  const restart =
    valid &&
    restartDate(addDays(preview.end, 1), {
      ...schedule,
      breaks: schedule.breaks.filter((row) => row.id !== plan?.id),
    });

  async function save(cancel = false) {
    if (busy || (!valid && !cancel)) return;
    if (today !== getDateKey(new Date())) {
      fail("The date changed. Check the dates and try again.");
      return;
    }
    wait(true);
    fail("");
    try {
      if (cancel && plan) await saveSchedule(schedule, { kind: "cancel", id: plan.id, date: today });
      else await saveSchedule(schedule, { kind: "range", start, end, id: plan?.id }, merging);
      close();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }

  return (
    <Sheet open title={plan ? "Edit dates" : "Pause tracking"} dirty={false} onClose={() => !busy && back()}>
      <fieldset disabled={busy} className={c.modes} aria-label="Break length">
        {presets.map((label) => (
          <label key={label} className={c.breakPreset}>
            {label}
            <input
              type="radio"
              name="length"
              className={c.radio}
              checked={preset === label}
              onChange={() => choose(label)}
            />
          </label>
        ))}
      </fieldset>
      {custom && (
        <div className={c.breakDates}>
          <Field
            label="First day"
            type="date"
            disabled={busy}
            value={first}
            onChange={(e) => setFirst(e.target.value)}
          />
          <Field
            label="Last day"
            type="date"
            disabled={busy}
            value={last}
            onChange={(e) => setLast(e.target.value)}
          />
        </div>
      )}
      {restart ? (
        <div className={c.panel} role="status">
          <div className={c.row}>
            <strong>{span}</strong>
            <span className={c.paused}>Ⅱ Not tracking</span>
          </div>
          {merging && (
            <>
              <span>
                Overlaps{" "}
                {preview.overlaps
                  .map((row) => formatFullDate(row.start) + " – " + formatFullDate(row.end))
                  .join(", ")}
              </span>
              <strong>
                Combined · {formatFullDate(preview.start)} – {formatFullDate(preview.end)}
              </strong>
            </>
          )}
          {!!exceptions.length && (
            <span>Keeping individual day settings for {exceptions.map(formatFullDate).join(", ")}.</span>
          )}
          <span>Tracking resumes on {formatFullDate(restart)}.</span>
          <span className={c.small}>Food stays in the journal. Weight and training are unchanged.</span>
        </div>
      ) : (
        <p role="alert" className={c.error}>
          Choose a valid range. The last day cannot precede the first.
        </p>
      )}
      {error && (
        <p role="alert" className={c.error}>
          {error}
        </p>
      )}
      {plan && plan.start > today && (
        <Button variant="quiet" disabled={busy} onClick={() => void save(true)}>
          Cancel scheduled break
        </Button>
      )}
      <div className={merging ? c.breakActions : c.footer}>
        <Button disabled={busy || !valid} onClick={() => void save()}>
          {!valid
            ? "Check dates"
            : merging
              ? "Merge breaks · " + span
              : plan
                ? "Save dates"
                : "Pause for " + span}
        </Button>
        <Button variant="quiet" disabled={busy} onClick={back}>
          Cancel
        </Button>
      </div>
    </Sheet>
  );
}
