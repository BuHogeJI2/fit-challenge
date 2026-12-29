import { createId, now } from "../db/record-fields";
import { parseDecimal } from "../numbers";
import type { TFood, TFoodEntry } from "./food.types";
import { emptyNutrients, validGrams } from "./nutrients";

export const sections = ["Breakfast", "Lunch", "Dinner", "Snack"];

export const blankFood = (kind: TFood["kind"], name = ""): TFood => ({
  id: createId(),
  name,
  brand: "",
  kind,
  unit: "",
  gramsPerUnit: null,
  usual: null,
  nutrients: emptyNutrients(),
  ingredients: [],
  yieldGrams: null,
  archived: false,
  revision: 0,
});

export function gramValue(text: string) {
  const n = parseDecimal(text);
  if (!validGrams(n)) throw Error("Enter a positive portion.");
  return n;
}

export function startPortion(
  rows: Pick<TFoodEntry, "ref" | "name" | "snapshot" | "grams" | "sourceVersion" | "measurement">[],
  date: string,
  section: string,
) {
  const batch = rows.length > 1 ? createId() : null;
  const stamp = now();
  return rows.map(({ ref, name, snapshot, grams, sourceVersion, measurement }) => ({
    ...(sourceVersion === undefined ? {} : { sourceVersion }),
    ...(measurement ? { measurement } : {}),
    id: createId(),
    batch,
    ref,
    name,
    snapshot,
    grams,
    date,
    section,
    createdAt: stamp,
    revision: 0,
  }));
}

export function uniqueRecent(rows: TFoodEntry[], foods: TFood[]) {
  const library = new Map(foods.map((row) => [row.id, row]));
  const recent = new Map<string, TFood>();
  for (const log of rows) {
    const item = library.get(log.ref);
    if (item && !item.archived && !recent.has(log.ref)) recent.set(log.ref, { ...item, usual: log.grams });
  }
  return [...recent.values()];
}
