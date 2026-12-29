import type { TFoodState, TFood, TFoodEntry, TNutrients } from "./food.types";
import { sumPortions, nutrientKeys } from "./nutrients";
import { validFoodData, validHistory, versionKey } from "./validate";

export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function previewCorrection(state: TFoodState, source: string, values: TNutrients) {
  const current = state.foods.find((f) => f.id === source);
  if (!current || current.kind === "meal" || current.kind === "recipe")
    throw Error("Edit a product or known label.");
  const keys = nutrientKeys.filter((k) => values[k] !== current.nutrients[k]);
  if (!keys.length) throw Error("Change a nutrient to review its impact.");
  if (
    !validFoodData(state.foods, state.foodLog) ||
    !validHistory(state.foods, state.foodLog, state.foodVersions, [])
  )
    throw Error("Check food links before correcting.");
  const patch = (n: TNutrients, updated: TNutrients) => {
    const next = { ...n };
    for (const k of keys) next[k] = updated[k];
    return next;
  };

  const byVersion = new Map(state.foodVersions.map((f) => [versionKey(f.id, f.revision), f]));
  const replacements = new Map<string, TFood>();
  const dependent = new Set<string>();
  const skippedDishes = new Set<string>();
  for (const food of state.foodVersions) {
    const key = versionKey(food.id, food.revision);
    if (food.id === source) {
      replacements.set(key, { ...food, nutrients: patch(food.nutrients, values) });
      continue;
    }
    if (food.kind !== "recipe" || !food.ingredients.some((p) => p.ref === source)) continue;
    dependent.add(food.id);
    if (food.ingredients.some((p) => !p.sourceVersion)) {
      skippedDishes.add(key);
      continue;
    }
    const ingredients = food.ingredients.map((p) => {
      const product = byVersion.get(versionKey(p.ref, p.sourceVersion!));
      if (!product || product.kind !== "product") throw Error("Missing ingredient version.");
      const nutrients = product.id === source ? patch(product.nutrients, values) : product.nutrients;
      return { snapshot: nutrients, grams: p.grams };
    });
    const batch = sumPortions(ingredients, food.yieldGrams!);
    replacements.set(key, { ...food, nutrients: patch(food.nutrients, batch) });
  }

  const before: TFoodState = { foods: [], foodVersions: [], foodLog: [] };
  const after: TFoodState = { foods: [], foodVersions: [], foodLog: [] };
  for (const [key, food] of replacements) {
    before.foodVersions.push(byVersion.get(key)!);
    after.foodVersions.push(food);
  }
  for (const food of state.foods) {
    const updated = replacements.get(versionKey(food.id, food.revision));
    if (!updated) continue;
    before.foods.push(food);
    after.foods.push({ ...updated, revision: food.revision + 1 });
  }
  const skipped: { entry: TFoodEntry; reason: string }[] = [];
  const unchanged: TFoodEntry[] = [];
  const results = new Map<string, TFoodEntry>();
  for (const entry of state.foodLog) {
    if (entry.unresolved) {
      skipped.push({ entry, reason: "Missing source" });
      continue;
    }
    const direct = entry.ref === source;
    if (!direct && !dependent.has(entry.ref)) continue;
    const key = entry.sourceVersion && versionKey(entry.ref, entry.sourceVersion);
    if (!direct && (!key || skippedDishes.has(key))) {
      skipped.push({ entry, reason: "Original recipe unavailable" });
      continue;
    }
    const label = direct ? values : key ? replacements.get(key)?.nutrients : undefined;
    if (!label) continue;
    const snapshot = patch(entry.snapshot, label);
    if (same(snapshot, entry.snapshot)) {
      unchanged.push(entry);
      continue;
    }
    const next = { ...entry, snapshot, revision: entry.revision + 1 };
    before.foodLog.push(entry);
    after.foodLog.push(next);
    results.set(entry.id, next);
  }

  const dates = [...new Set(before.foodLog.map((r) => r.date))]
    .sort()
    .reverse()
    .map((date) => {
      const rows = state.foodLog.filter((r) => r.date === date);
      const total = (list: TFoodEntry[]) => ({
        before: sumPortions(list),
        after: sumPortions(list.map((r) => results.get(r.id) ?? r)),
      });
      const meals = [...new Set(rows.filter((r) => results.has(r.id)).map((r) => r.section))].map(
        (section) => ({ section, ...total(rows.filter((r) => r.section === section)) }),
      );
      return { date, ...total(rows), meals };
    });
  return {
    source,
    values,
    before,
    after,
    dates,
    unchanged,
    skipped,
    skippedDishes: [...skippedDishes],
    dependent: [...dependent],
  };
}
export type TImpact = ReturnType<typeof previewCorrection>;
