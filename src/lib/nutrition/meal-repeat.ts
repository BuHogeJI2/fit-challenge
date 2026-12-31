import type { TFoodEntry, TFood } from "./food.types";
import { applyPortion, portionValue } from "./portion-value";
import { startPortion } from "./entry";
import { usualRows } from "./serving";

export function repeatDraft(rows: TFoodEntry[], date: string) {
  const copies = startPortion(rows, date, rows[0].section);
  return copies.map((entry, i) => ({
    entry,
    value: portionValue(entry),
    original: rows[i].grams,
    unavailable: rows[i].unresolved,
  }));
}
export function extraItems(food: TFood, foods: TFood[], date: string, section: string) {
  return startPortion(usualRows(food, foods), date, section).map((entry) => ({
    entry,
    value: portionValue(entry),
    original: 0,
    unavailable: undefined,
  }));
}
export function resolveCopy(items: ReturnType<typeof repeatDraft>, foods: TFood[], batch: string) {
  return items.map(({ entry, value, unavailable }) => {
    const food = foods.find((f) => f.id === entry.ref);
    if (unavailable || !food || food.archived)
      throw Error(entry.name + " is unavailable. Remove or replace it.");
    return { ...applyPortion(entry, value), batch };
  });
}
