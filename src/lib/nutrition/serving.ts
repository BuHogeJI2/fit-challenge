import type { TFood, TIngredient } from "./food.types";
import { displayAmount, portionRows, sumPortions } from "./nutrients";
import { measure } from "./units";

export const foodTitle = (food: TFood) =>
  ({ product: "Product", manual: "Dish", recipe: "Dish", meal: "Template" })[food.kind];
export function servingText(row: Pick<TIngredient, "measurement" | "grams">) {
  const m = row.measurement;
  const resolved = displayAmount(row.grams, 3) + " " + (m?.basis ?? "g");
  return m?.unit === "pc"
    ? (Number(m.amount.toFixed(2)) === m.amount ? "" : "≈ ") + displayAmount(m.amount, 2) + (m.amount === 1 ? " pc" : " pcs") + " · " + resolved
    : resolved;
}
export function usualIngredient(food: TFood) {
  const grams = food.usual ?? 100;
  const basis = food.basis ?? "g";
  const factor = food.usualUnit === "pc" && food.gramsPerUnit;
  const measurement = factor ? { ...measure(grams / factor, "pc", basis, factor), resolved: grams } : measure(grams, basis, basis);
  return { ref: food.id, grams: measurement.resolved, measurement };
}

export function usualRows(food: TFood, foods: TFood[]) {
  const parts = portionRows(food, foods, food.usual ?? 100);
  return parts.map((p, i) => {
    const measurement =
      food.kind === "meal" ? food.ingredients[i].measurement : usualIngredient(food).measurement;
    if (!measurement) return { ...p, measurement: measure(p.grams, "g", "g") };
    return { ...p, grams: measurement.resolved, measurement };
  });
}
export function servingSummary(food: TFood, foods: TFood[]) {
  if (!food.usual && food.kind !== "meal") return { amount: "Choose portion", kcal: null, protein: null };
  try {
    const parts = usualRows({ ...food, archived: false }, foods);
    return {
      amount:
        food.kind === "meal"
          ? parts.length + (parts.length === 1 ? " item" : " items")
          : servingText(parts[0]),
      ...sumPortions(parts),
    };
  } catch {
    return { amount: "Review items", kcal: null, protein: null };
  }
}
