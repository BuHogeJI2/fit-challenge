import { useState } from "react";
import { rankFoods } from "../../lib/nutrition/library";
import { servingSummary } from "../../lib/nutrition/serving";
import { displayAmount } from "../../lib/nutrition/nutrients";
import { sections } from "../../lib/nutrition/entry";
import { Button, Field } from "../ui";
import { foodJournalClasses as c } from "../food-journal/food-journal.styles";
import type { IPickerProps } from "./food-picker.types";

export function FoodPicker({ foods, logs, query, search, busy, meal, choose, select, browse }: IPickerProps) {
  const [limit, more] = useState(12);
  const matches = rankFoods(foods, logs, query);
  const visible = matches.slice(0, limit);
  return (
    <>
      {!meal && (
        <label>
          Meal
          <select className={c.selector} value="" onChange={(e) => choose(e.target.value)}>
            <option value="" disabled>
              Choose meal
            </option>
            {[...new Set([...sections, ...logs.map((l) => l.section)])].map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
      )}
      <Field
        label="Search foods and templates"
        type="search"
        value={query}
        onChange={(e) => {
          search(e.target.value);
          more(12);
        }}
      />
      {!visible.length && (
        <p className={c.small}>{query ? "No matches." : "Create your first product or dish."}</p>
      )}
      {[true, false].map((pinned) => {
        const items = visible.filter((f) => !!f.pinned === pinned);
        if (!items.length) return null;
        return (
          <section key={String(pinned)}>
            <h3 className={c.section}>{pinned ? "Favorites" : "Most used"}</h3>
            {items.map((item) => {
              const { amount, kcal, protein } = servingSummary(item, foods);
              return (
                <div key={item.id} className={c.row}>
                  <button className={c.pick} disabled={busy} onClick={() => select(item, false)}>
                    <span>
                      <strong>{item.name}</strong> {item.brand}
                      <span className={c.detail}>
                        {amount} · {displayAmount(kcal)} kcal · {displayAmount(protein)} g protein
                      </span>
                    </span>
                  </button>
                  <Button
                    variant="soft"
                    aria-label={"Add " + item.name + " usual portion"}
                    disabled={busy}
                    onClick={() => select(item, true)}
                  >
                    ＋
                  </Button>
                </div>
              );
            })}
          </section>
        );
      })}
      {limit < matches.length && (
        <Button variant="quiet" onClick={() => more(limit + 12)}>
          Show more
        </Button>
      )}
      <Button variant="quiet" onClick={browse}>
        Browse library ›
      </Button>
    </>
  );
}
