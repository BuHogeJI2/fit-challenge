import type { TFood, TNutrients, TIngredient, TFoodEntry } from "./food.types";

export const nutrientKeys = ["kcal", "protein", "carbs", "fat"] as const;
export const emptyNutrients = (): TNutrients => ({ kcal: null, protein: null, carbs: null, fat: null });

export const validGrams = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value > 0 && value <= Number.MAX_SAFE_INTEGER;

export function convertGrams(quantity: number, conversion: number | null) {
  if (!validGrams(quantity) || !validGrams(conversion) || !validGrams(quantity * conversion)) {
    throw Error("Enter a positive amount and grams per unit.");
  }
  return quantity * conversion;
}

export function sumPortions(portions: { snapshot: TNutrients; grams: number }[], yieldGrams = 100) {
  if (!validGrams(yieldGrams)) throw Error("Enter the measured cooked yield.");
  const totals = emptyNutrients();
  for (const key of nutrientKeys) {
    if (!portions.length) continue;
    let sum = 0;
    for (const { snapshot, grams } of portions) {
      if (!validGrams(grams)) throw Error("Enter positive grams.");
      if (snapshot[key] === null) {
        sum = NaN;
        break;
      }
      sum += (snapshot[key] * grams) / 100;
      if (!Number.isFinite(sum)) throw Error("Portion too large.");
    }
    if (Number.isNaN(sum)) continue;
    totals[key] = (sum * 100) / yieldGrams;
    if (!Number.isFinite(totals[key])) throw Error("Check cooked yield.");
  }
  return totals;
}

export function recipeValues(parts: TIngredient[], foods: TFood[], yieldGrams: number) {
  if (!parts.length) throw Error("Add an ingredient.");
  return sumPortions(
    parts.map((part) => {
      const product = foods.find((item) => item.id === part.ref);
      if (!product || product.kind !== "product") throw Error("Select an ingredient from products.");
      return { snapshot: product.nutrients, grams: part.grams };
    }),
    yieldGrams,
  );
}

export const snapshotPortion = (food: TFood, grams: number) => {
  if (food.kind === "meal" || food.archived || !validGrams(grams))
    throw Error("Select a current food and enter grams.");
  return {
    ref: food.id,
    name: food.name,
    snapshot: { ...food.nutrients },
    grams,
    sourceVersion: food.revision,
  };
};

export function portionRows(food: TFood, foods: TFood[], grams: number) {
  if (food.kind !== "meal") return [snapshotPortion(food, grams)];
  if (food.archived) throw Error("This meal is archived.");
  return food.ingredients.map((part) => {
    const item = foods.find((row) => row.id === part.ref);
    if (!item) throw Error("Missing meal item.");
    return snapshotPortion(item, part.grams);
  });
}

export function macroEnergy({ protein, carbs, fat }: TNutrients) {
  if (protein === null || carbs === null || fat === null) return null;
  const energy = protein * 4 + carbs * 4 + fat * 9;
  return energy > 0
    ? { energy, protein: (400 * protein) / energy, carbs: (400 * carbs) / energy, fat: (900 * fat) / energy }
    : null;
}

export function dailyNutrition(rows: TFoodEntry[], goal: number | null) {
  const values = sumPortions(rows);
  return {
    values,
    shares: macroEnergy(values),
    remaining: values.protein === null || goal === null ? null : Math.max(0, goal - values.protein),
  };
}

export const displayAmount = (value: number | null, places = 1) =>
  value === null
    ? "—"
    : Number(value.toFixed(places)).toLocaleString("en-US", { maximumFractionDigits: places });

export const findFoods = (items: TFood[], query: string) => {
  const normalize = (text: string) => text.trim().replace(/\s+/gu, " ").toLowerCase();
  return items.filter(
    (food) => !food.archived && normalize(food.name + " " + food.brand).includes(normalize(query)),
  );
};
