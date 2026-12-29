import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { listFoods, saveFood } from "../../lib/db/food.repo";
import { mealTemplate } from "../../lib/nutrition/entry";
import { servingText, usualRows } from "../../lib/nutrition/serving";
import { displayAmount, sumPortions } from "../../lib/nutrition/nutrients";
import { Button, Sheet, Field, useToast } from "../ui";
import { foodJournalClasses as c } from "../food-journal/food-journal.styles";
import type { IMealTemplateProps } from "./meal-template.types";

export function MealTemplate({ items, generation, close }: IMealTemplateProps) {
  const foods = useLiveQuery(listFoods, []);
  const [name, rename] = useState("Usual " + items[0].section.toLowerCase());
  const [source] = useState(() => mealTemplate(items, name));
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const toast = useToast();
  if (!foods) return <p>Loading template…</p>;
  const missing = items.filter((row) => !foods.some((f) => f.id === row.ref && !f.archived));
  const totals = missing.length ? null : sumPortions(usualRows(source, foods));
  async function save() {
    if (busy) return;
    wait(true);
    try {
      await saveFood({ ...source, name }, generation);
      toast.show({ message: "Template saved." });
      close();
    } catch {
      fail("Review the items and try again.");
      wait(false);
    }
  }
  return (
    <Sheet
      title="Save as template"
      open
      onClose={() => {
        if (!busy) close();
      }}
      dirty={name !== source.name}
    >
      <Field label="Template name" value={name} onChange={(event) => rename(event.target.value)} />
      <section className={c.panel}>
        <h3 className={c.title}>
          {items.length} {items.length === 1 ? "item" : "items"}
        </h3>
        {items.map((row) => (
          <div key={row.id} className={c.row}>
            <span>
              {foods.find((f) => f.id === row.ref)?.name ?? row.name}
              {missing.includes(row) && " · Unavailable"}
            </span>
            <strong>{servingText(row)}</strong>
          </div>
        ))}
        {totals ? (
          <div className={c.row}>
            Total{" "}
            <strong>
              {displayAmount(totals.kcal)} kcal · {displayAmount(totals.protein)} g protein
            </strong>
          </div>
        ) : (
          <p role="alert">Restore unavailable items in Library first.</p>
        )}
      </section>
      <p className={c.small}>Uses current labels. Each portion stays editable when you log the meal.</p>
      {error && <p role="alert">{error}</p>}
      <Button disabled={busy || !name.trim() || !!missing.length} onClick={() => void save()}>
        Save template
      </Button>
    </Sheet>
  );
}
