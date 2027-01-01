import type { TFoodEntry } from "../lib/nutrition/food.types";
import { legacyFoodJournal } from "./legacy-food-fixture";

export function holidayMeals(): TFoodEntry[] {
  const values = [
    ["2026-12-27", 2100, 150],
    ["2026-12-29", 2300, 160],
    ["2026-12-30", 374, 31.6],
    ["2026-12-31", 254, 19.6],
  ] as const;
  const [entry] = legacyFoodJournal().data.foodLog;

  return values.map(([date, kcal, protein], i) => ({
    ...entry,
    id: "holiday-" + i,
    date,
    batch: null,
    section: "Breakfast",
    grams: 100,
    snapshot: { kcal, protein, carbs: 20, fat: 10 },
  }));
}
