import { formatFullDate } from "../../lib/dates";
import { useState } from "react";
import { readFoodState, commitCorrection } from "../../lib/db/corrections.repo";
import { previewCorrection, type TImpact } from "../../lib/nutrition/corrections";
import { parseDecimal } from "../../lib/numbers";
import { displayAmount, nutrientKeys, sumPortions } from "../../lib/nutrition/nutrients";
import { servingText } from "../../lib/nutrition/serving";
import { Button, Stepper } from "../ui";
import { foodJournalClasses as c } from "../food-journal/food-journal.styles";
import type { ICorrectionProps } from "./food-details.types";

function Review({ impact }: { impact: TImpact }) {
  return (
    <section className={c.panel}>
      <strong>Review linked changes</strong>
      <span>
        Entries {impact.after.foodLog.length} · Dates {impact.dates.length} · Linked dishes{" "}
        {impact.dependent.length}
      </span>
      {impact.dates.map((day) => (
        <div key={day.date}>
          <strong>
            {formatFullDate(day.date)} · {displayAmount(day.before.kcal)} → {displayAmount(day.after.kcal)}{" "}
            kcal
          </strong>
          {impact.before.foodLog.map((row, i) => {
            if (row.date !== day.date) return null;
            const from = sumPortions([row]),
              to = sumPortions([impact.after.foodLog[i]]);
            return (
              <div className={c.row} key={row.id}>
                {row.name} · {row.section} · {servingText(row)}
                <span>
                  {nutrientKeys
                    .filter((k) => from[k] !== to[k])
                    .map((k) => displayAmount(from[k]) + " → " + displayAmount(to[k]) + " " + k)
                    .join(" · ")}
                </span>
              </div>
            );
          })}
        </div>
      ))}
      {impact.skippedDishes.length > 0 && (
        <p>{impact.skippedDishes.length} dish versions skipped · missing ingredients</p>
      )}
      {impact.skipped.map(({ entry, reason }) => (
        <p key={entry.id}>
          Skipped {entry.name} · {formatFullDate(entry.date)} · {reason}
        </p>
      ))}
    </section>
  );
}

export function Correction({ food, generation, duplicate, cancel, saved }: ICorrectionProps) {
  const [original] = useState(food);
  const [text, change] = useState(() =>
    Object.fromEntries(nutrientKeys.map((k) => [k, String(food.nutrients[k] ?? "")])),
  );
  const [impact, show] = useState<TImpact>();
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const [id] = useState(() => crypto.randomUUID());

  async function review() {
    if (busy) return;
    wait(true);
    fail("");
    try {
      if (impact) {
        const result = await commitCorrection(impact, generation, id);
        saved(result.after.foodLog.length);
      } else {
        const values = { ...food.nutrients };
        for (const k of nutrientKeys) {
          const v = text[k].trim();
          const parsed = parseDecimal(v);
          if (v && (parsed === null || parsed < 0 || parsed > Number.MAX_SAFE_INTEGER))
            throw Error("Check the label values.");
          values[k] = parsed;
        }
        if (Object.values(values).every((v) => v === null)) throw Error("Enter at least one nutrient.");
        const state = await readFoodState();
        if (state.foods.find((f) => f.id === food.id)?.revision !== original.revision)
          throw Error("Food changed. Reopen details.");
        show(previewCorrection(state, food.id, values));
      }
    } catch (e) {
      fail(e instanceof Error ? e.message : "Could not save.");
      show(undefined);
    } finally {
      wait(false);
    }
  }

  return (
    <div className={c.stack}>
      <strong>
        {food.name} · per 100 {food.basis ?? "g"}
      </strong>
      {nutrientKeys.map((k) => (
        <Stepper
          key={k}
          label={{ kcal: "Calories", protein: "Protein", carbs: "Carbs", fat: "Fat" }[k]}
          value={text[k]}
          min={0}
          precision={3}
          unit={k === "kcal" ? "kcal" : "g"}
          disabled={busy}
          onValue={(v) => {
            change({ ...text, [k]: v });
            show(undefined);
          }}
        />
      ))}
      {impact && <Review impact={impact} />}
      {error && (
        <p role="alert" className={c.error}>
          {error}
        </p>
      )}
      <Button
        variant="outline"
        disabled={busy}
        onClick={() => duplicate(impact ? { ...food, nutrients: impact.values } : food)}
      >
        Duplicate instead
      </Button>
      <Button disabled={busy} onClick={() => void review()}>
        {impact ? "Save and update all" : "Review changes"}
      </Button>
      <Button variant="quiet" disabled={busy} onClick={cancel}>
        Cancel
      </Button>
    </div>
  );
}
