import { legacyFoodJournal } from "./legacy-food-fixture";
import type { TFood, TFoodEntry, TFoodState } from "../lib/nutrition/food.types";

export function correctionFixture(): TFoodState {
  const data = legacyFoodJournal().data;
  const source: TFood = {
    ...data.foods.find((food) => food.kind === "manual")!,
    id: "label",
    kind: "manual",
    nutrients: { kcal: 168, protein: 15, fat: 6.2, carbs: 13 },
  };
  const earlier = { ...source, revision: 1, nutrients: { ...source.nutrients, kcal: 160 } };
  const day = "2026-12-20";
  const extra = { ...source, id: "extra", nutrients: { ...source.nutrients, kcal: 166, protein: 18.6 } };
  const lunch = { ...source, id: "lunch", nutrients: { ...source.nutrients, kcal: 450, protein: 30 } };
  const entry = (id: string, f: TFood, grams: number, section: string, date = day): TFoodEntry => ({
    ...data.foodLog[0],
    id,
    ref: f.id,
    snapshot: f.nutrients,
    sourceVersion: f.revision,
    grams,
    date,
    section,
  });
  return {
    foods: [source, extra, lunch],
    foodVersions: [source, earlier, extra, lunch],
    foodLog: [
      entry("1", source, 250, "Breakfast"),
      entry("2", source, 150, "Snack"),
      entry("3", earlier, 200, "Snack", "2026-12-10"),
      entry("4", extra, 100, "Breakfast"),
      entry("5", lunch, 100, "Lunch"),
    ],
  };
}
