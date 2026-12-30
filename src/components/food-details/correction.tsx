import { formatFullDate } from "../../lib/dates";
import type { TImpact } from "../../lib/nutrition/corrections";
import type { TCorrection } from "../../lib/nutrition/food.types";
import { displayAmount, nutrientKeys, sumPortions } from "../../lib/nutrition/nutrients";
import { servingText } from "../../lib/nutrition/serving";
import { foodJournalClasses as c } from "../food-journal/food-journal.styles";

export function ChangedPortions({
  impact,
  date,
}: {
  impact: Pick<TCorrection, "before" | "after">;
  date: string;
}) {
  return (
    <>
      {impact.before.foodLog.map((row, i) => {
        if (row.date !== date) return null;
        const from = sumPortions([row]),
          to = sumPortions([impact.after.foodLog[i]]);
        return (
          <div key={row.id} className={c.row}>
            <span>
              {row.section} · {row.name} · {servingText(row)}
            </span>
            <strong>
              {nutrientKeys
                .filter((k) => from[k] !== to[k])
                .map(
                  (k) =>
                    displayAmount(from[k]) +
                    " → " +
                    displayAmount(to[k]) +
                    " " +
                    (k === "kcal" ? "kcal" : "g " + k),
                )
                .join(" · ")}
            </strong>
          </div>
        );
      })}
    </>
  );
}

export function Review({ impact }: { impact: TImpact }) {
  return (
    <section className={c.panel}>
      <strong>Review linked changes</strong>
      <span>
        Entries {impact.after.foodLog.length} · Dates {impact.dates.length} · Linked dishes{" "}
        {impact.dependent.length}
      </span>
      {impact.dates.map((day) => (
        <div key={day.date} className={c.ingredient}>
          <strong>{formatFullDate(day.date)}</strong>
          <ChangedPortions impact={impact} date={day.date} />
          <strong>
            Day total · {displayAmount(day.before.kcal)} → {displayAmount(day.after.kcal)} kcal
          </strong>
          <span>
            Protein · {displayAmount(day.before.protein)} → {displayAmount(day.after.protein)} g
          </span>
        </div>
      ))}
      <p className={c.small}>
        Updates linked versions. Save a separate copy to keep the current recipe and history.
      </p>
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
