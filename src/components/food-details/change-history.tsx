import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { formatFullDate, getDateKey } from "../../lib/dates";
import {
  canUndoCorrection,
  listCorrections,
  readFoodState,
  undoCorrection,
} from "../../lib/db/corrections.repo";
import type { TCorrection, TFood } from "../../lib/nutrition/food.types";
import { displayAmount, nutrientKeys } from "../../lib/nutrition/nutrients";
import { Button } from "../ui";
import { Icon } from "../ui/icon";
import { foodJournalClasses as c } from "../food-journal/food-journal.styles";
import { ChangedPortions } from "./correction";

function timestamp(value: string) {
  const time = new Date(value);
  return formatFullDate(getDateKey(time)) + " · " + time.toTimeString().slice(0, 5);
}

function changes(record: TCorrection) {
  const before = record.before.foods.find((f) => f.id === record.source)!.nutrients;
  const after = record.after.foods.find((f) => f.id === record.source)!.nutrients;
  return (
    nutrientKeys
      .filter((k) => before[k] !== after[k])
      .map(
        (k) =>
          displayAmount(before[k]) + " → " + displayAmount(after[k]) + (k === "kcal" ? " kcal" : " g " + k),
      )
      .join(" · ") || "Recipe updated"
  );
}

export function CorrectionUndo({
  record,
  generation,
  onUndo,
}: {
  record: TCorrection;
  generation: number;
  onUndo?: () => void;
}) {
  const [message, notify] = useState("");
  const [busy, wait] = useState(false);
  const safe = useLiveQuery(async () => canUndoCorrection(record, await readFoodState()), [record]);
  async function undo() {
    wait(true);
    try {
      if (await undoCorrection(record.id, generation)) {
        if (onUndo) onUndo();
        else notify("Previous values restored.");
      } else notify("Entries changed. Undo unavailable.");
    } catch {
      notify("Could not undo. Try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <>
      {message && <p role="status">{message}</p>}
      {!record.undone &&
        (safe === false ? (
          <p className={c.small}>Undo unavailable. A later change depends on these values.</p>
        ) : (
          <Button
            size="sm"
            variant={onUndo ? "quiet" : "outline"}
            disabled={!safe || busy}
            onClick={() => void undo()}
          >
            Undo
          </Button>
        ))}
    </>
  );
}

export function ChangeHistory({
  food,
  generation,
  saved,
  show,
}: {
  food: TFood;
  generation: number;
  saved: string;
  show: (value: string | null) => void;
}) {
  const records = useLiveQuery(() => listCorrections(food.id), [food.id]);
  const visible = saved ? records?.filter((item) => item.id === saved) : records;
  return (
    <section className={c.stack}>
      {!saved && (
        <Button variant="quiet" onClick={() => show(null)}>
          <Icon name="Left" /> Back to details
        </Button>
      )}
      <strong>
        {food.name} · per 100 {food.basis ?? "g"}
      </strong>
      {!visible && <p role="status">Loading changes…</p>}
      {visible?.length === 0 && <p>Changes to linked nutrition will appear here.</p>}
      {visible?.map((record, i) => {
        const dates = [...new Set(record.before.foodLog.map((row) => row.date))].sort().reverse();
        const count = record.after.foodLog.length;
        return (
          <div key={record.id} className={c.panel}>
            <details open={i === 0}>
              <summary className={c.history}>
                <span>Saved {timestamp(record.createdAt)}</span>
                <strong className={c.pill}>{record.undone ? "Reverted" : "Applied"}</strong>
                <p className={c.title}>{changes(record)}</p>
              </summary>
              <div className={c.stack}>
                <span>
                  {count} {count === 1 ? "entry" : "entries"} updated.
                </span>
                <span className={c.small}>
                  Dates {dates.length} · Linked dishes {record.before.foods.length - 1}
                </span>
                {record.revertedAt && <span>Reverted on {timestamp(record.revertedAt)}</span>}
                {dates.map((date) => {
                  const day = record.dates?.find((d) => d.date === date);
                  return (
                    <div className={c.ingredient} key={date}>
                      <a className={c.line} href={"#/food?date=" + date}>
                        {formatFullDate(date)} <Icon name="Right" />
                      </a>
                      <ChangedPortions impact={record} date={date} />
                      {day && (
                        <>
                          <strong>
                            Day total · {displayAmount(day.before.kcal)} → {displayAmount(day.after.kcal)}{" "}
                            kcal
                          </strong>
                          <span>
                            Protein · {displayAmount(day.before.protein)} → {displayAmount(day.after.protein)}{" "}
                            g
                          </span>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </details>
            {i === 0 && <CorrectionUndo record={record} generation={generation} />}
          </div>
        );
      })}
      {saved && (
        <>
          <Button onClick={() => show(null)}>Done</Button>
          <Button variant="quiet" onClick={() => show("")}>
            Change history
          </Button>
        </>
      )}
    </section>
  );
}
