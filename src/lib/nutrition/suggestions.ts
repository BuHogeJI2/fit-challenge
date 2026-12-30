import type { TFood, TFoodEntry } from "./food.types";
import { rankFoods, foodUsage } from "./library";

export function pickerOrder(foods: TFood[], logs: TFoodEntry[], meal: string) {
  const ranked = rankFoods(foods, logs);
  const local = foodUsage(logs.filter((l) => l.section === meal));
  const usage = foodUsage(logs);
  const frequent = ranked
    .filter((f) => (local.get(f.id)?.count ?? 0) >= 2)
    .sort((a, b) => {
      const x = local.get(a.id)!,
        y = local.get(b.id)!;
      return (
        y.count - x.count ||
        y.last.localeCompare(x.last) ||
        a.name.localeCompare(b.name, "en") ||
        a.id.localeCompare(b.id)
      );
    })
    .slice(0, 3);
  const suggestions = new Set(frequent.map((f) => f.id));
  const remaining = ranked.filter((f) => !suggestions.has(f.id));
  return [
    ...frequent.map((f) => ({ id: f.id, group: "Frequently eaten for " + meal.toLowerCase() })),
    ...remaining.map((f) => ({
      id: f.id,
      group: f.pinned ? "Favorites" : usage.has(f.id) ? "Most used" : "Other foods",
    })),
  ];
}
