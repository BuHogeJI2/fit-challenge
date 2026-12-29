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
  templateId?: string,
) {
  const batch = rows.length > 1 || templateId ? createId() : null;
  const stamp = now();
  return rows.map(({ ref, name, snapshot, grams, sourceVersion, measurement }) => ({
    ...(sourceVersion === undefined ? {} : { sourceVersion }),
    ...(measurement ? { measurement } : {}),
    ...(templateId ? { templateId } : {}),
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

export function mealTemplate(rows: TFoodEntry[], name: string): TFood {
  return {
    ...blankFood("meal", name),
    ingredients: rows.map(({ ref, grams, measurement }) => ({
      ref,
      grams,
      ...(measurement ? { measurement } : {}),
    })),
  };
}
