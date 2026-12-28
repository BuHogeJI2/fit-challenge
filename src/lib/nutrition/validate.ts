import { parseDateKey } from "../dates";
import type { TNutrients, TFood, TFoodEntry } from "./food.types";
import { nutrientKeys, validGrams, sumPortions } from "./nutrients";

export const exact = (object: unknown, keys: string): object is Record<string, unknown> =>
  Boolean(object) &&
  typeof object === "object" &&
  !Array.isArray(object) &&
  Object.keys(object!).sort().join(" ") === keys;

const name = (value: unknown): value is string => typeof value === "string" && Boolean(value.trim());
const revision = (v: unknown) => Number.isSafeInteger(v) && Number(v) > 0;
const nutrients = (value: unknown): value is TNutrients =>
  exact(value, "carbs fat kcal protein") &&
  nutrientKeys.every((key) => {
    const amount = value[key];
    return (
      amount === null ||
      (typeof amount === "number" &&
        Number.isFinite(amount) &&
        amount >= 0 &&
        amount <= Number.MAX_SAFE_INTEGER)
    );
  });

export function validFood(input: unknown): input is TFood {
  if (
    !exact(
      input,
      "archived brand gramsPerUnit id ingredients kind name nutrients revision unit usual yieldGrams",
    ) ||
    !name(input.name) ||
    !name(input.id) ||
    typeof input.brand !== "string" ||
    typeof input.unit !== "string" ||
    !revision(input.revision) ||
    typeof input.archived !== "boolean" ||
    !(input.usual === null || validGrams(input.usual)) ||
    !nutrients(input.nutrients) ||
    !Array.isArray(input.ingredients) ||
    !input.ingredients.every((part) => exact(part, "grams ref") && name(part.ref) && validGrams(part.grams))
  )
    return false;
  if (input.unit.trim() ? !validGrams(input.gramsPerUnit) : input.gramsPerUnit !== null) return false;
  const calculated = input.kind === "recipe";
  if (calculated ? !validGrams(input.yieldGrams) : input.yieldGrams !== null) return false;
  if (input.kind === "meal")
    return input.ingredients.length > 0 && Object.values(input.nutrients).every((n) => n === null);
  return calculated
    ? input.ingredients.length > 0
    : (input.kind === "manual" || input.kind === "product") && input.ingredients.length === 0;
}

export function validFoodEntry(input: unknown): input is TFoodEntry {
  if (
    !exact(input, "batch createdAt date grams id name ref revision section snapshot") ||
    !name(input.id) ||
    !name(input.name) ||
    !name(input.ref) ||
    !name(input.section) ||
    !(input.batch === null || name(input.batch)) ||
    !revision(input.revision) ||
    typeof input.date !== "string" ||
    !parseDateKey(input.date) ||
    typeof input.createdAt !== "string" ||
    !Number.isFinite(Date.parse(input.createdAt)) ||
    new Date(input.createdAt).toISOString() !== input.createdAt ||
    !validGrams(input.grams) ||
    !nutrients(input.snapshot)
  )
    return false;
  try {
    sumPortions([input as TFoodEntry]);
    return true;
  } catch {
    return false;
  }
}

export function validFoodData(foods: unknown, logs: unknown[]) {
  if (!Array.isArray(foods) || !foods.every(validFood) || !logs.every(validFoodEntry)) return false;
  const definitions = new Map(foods.map((row) => [row.id, row]));
  const ids = new Set(logs.map((row) => row.id));
  if (definitions.size !== foods.length || ids.size !== logs.length) return false;
  for (const food of foods) {
    for (const part of food.ingredients) {
      const target = definitions.get(part.ref);
      if (!target || target.kind === "meal" || (food.kind === "recipe" && target.kind !== "product"))
        return false;
    }
  }
  return logs.every((row) => {
    const definition = definitions.get(row.ref);
    return definition && definition.kind !== "meal";
  });
}
