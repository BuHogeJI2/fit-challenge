import type { TFoodEntry, TFood } from "./food.types";
import { measure, parseAmount } from "./units";
import { startPortion } from "./entry";
import { usualRows } from "./serving";

export function repeatDraft(rows: TFoodEntry[], date: string) {
  const copies = startPortion(rows, date, rows[0].section);
  return copies.map((entry, i) => ({
    entry,
    amount: String(entry.measurement?.amount ?? entry.grams),
    original: rows[i].grams,
    unavailable: rows[i].unresolved,
  }));
}
export function extraItems(food: TFood, foods: TFood[], date: string, section: string) {
  return startPortion(usualRows(food, foods), date, section).map((entry) => ({
    entry,
    amount: String(entry.measurement?.amount ?? entry.grams),
    original: 0,
    unavailable: undefined,
  }));
}
export function resolveCopy(items: ReturnType<typeof repeatDraft>, foods: TFood[], batch: string) {
  return items.map(({ entry, amount, unavailable }) => {
    const food = foods.find((f) => f.id === entry.ref);
    if (unavailable || !food || food.archived)
      throw Error(entry.name + " is unavailable. Remove or replace it.");
    const m = entry.measurement;
    const quantity = parseAmount(amount);
    if (quantity === (m?.amount ?? entry.grams)) return { ...entry, batch };
    const measurement = measure(quantity, m?.unit ?? "g", m?.basis ?? "g", m?.factor);
    return { ...entry, measurement, grams: measurement.resolved, batch };
  });
}
