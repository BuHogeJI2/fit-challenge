import { Icon } from "../ui/icon";
import { useState } from "react";
import { formatFullDate } from "../../lib/dates";
import { markFoodDay } from "../../lib/db/food-days.repo";
import { dayStatus } from "../../lib/nutrition/day-status";
import { Button, Sheet } from "../ui";
import { foodJournalClasses as c } from "./food-journal.styles";
import type { IDayStatusProps } from "./food-journal.types";

export function DayStatus({ date, today, marked, generation }: IDayStatusProps) {
  const [draft, set] = useState<{ expected: boolean; value: boolean }>();
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const status = dayStatus(date, today, marked);
  async function save() {
    if (!draft || busy) return;
    wait(true);
    try {
      await markFoodDay(date, draft.value, draft.expected, generation);
      set(undefined);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <button
        className={c.dayStatus}
        onClick={() => {
          fail("");
          set({ value: marked, expected: marked });
        }}
      >
        <span className={c.pill}>
          {status}
          {marked && date === today ? " *" : ""}
        </span>
      </button>
      {draft && (
        <Sheet
          open
          title="Day status"
          dirty={false}
          onClose={() => {
            if (!busy) set(undefined);
          }}
        >
          <strong>{formatFullDate(date)}</strong>
          {[false, true].map((value) => (
            <button
              key={String(value)}
              className={c.statusOption}
              aria-pressed={draft.value === value}
              disabled={busy}
              onClick={() => set({ ...draft, value })}
            >
              <strong>
                {value ? "Incomplete" : "Automatic"} {draft.value === value && <Icon name="Check" />}
              </strong>
              <span className={c.small}>
                {value
                  ? "Exclude from Full days averages."
                  : date === today
                    ? "Counts tomorrow if food is logged."
                    : "Include this logged day."}
              </span>
            </button>
          ))}
          <p className={c.small}>Your entries stay visible in the journal and charts.</p>
          {error && (
            <p role="alert" className={c.error}>
              {error}
            </p>
          )}
          <Button disabled={busy} onClick={() => void save()}>
            Done
          </Button>
        </Sheet>
      )}
    </>
  );
}
