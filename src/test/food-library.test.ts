import { it, expect } from "vitest";
import { legacyFoodJournal } from "./legacy-food-fixture";
import { rankFoods } from "../lib/nutrition/library";

it("counts the entire journal and one use per surviving template application", () => {
  const { foods, foodLog } = legacyFoodJournal().data;
  const logs = Array.from({ length: 220 }, (_, i) => ({
    ...foodLog[0],
    id: String(i),
    ref: i < 120 ? "p" : "r",
    batch: "group",
    templateId: "t",
  }));
  const ranked = rankFoods([...foods, foods[0]], logs);
  expect(ranked.map((f) => f.id)).toEqual(["p", "r", "t", "s"]);
  expect(rankFoods(foods, logs.slice(120)).map((f) => f.id)).toEqual(["r", "t", "s", "p"]);
  expect(rankFoods(foods, logs, "farm", "Products")).toHaveLength(1);
  expect(
    rankFoods(
      foods.map((f) => ({ ...f, pinned: f.id === "t" })),
      logs,
      "",
      "All",
      "Alphabetical",
    )[0].id,
  ).toBe("t");
});

import { pickerOrder } from "../lib/nutrition/suggestions";

it("ranks only repeated matching meals, with each ID appearing once", () => {
  const { foods, foodLog } = legacyFoodJournal().data;
  const catalog = foods.map((f) => ({ ...f, pinned: f.id === "s" }));
  const logs = ["r", "r", "p", "p", "p", "m", "m"].map((ref, i) => ({
    ...foodLog[0],
    ref,
    id: String(i),
    section: i === 2 ? "Lunch" : "Breakfast",
  }));
  expect(pickerOrder(catalog, logs, "Breakfast").map((f) => [f.id, f.group])).toEqual([
    ["r", "Frequently eaten for breakfast"],
    ["p", "Frequently eaten for breakfast"],
    ["s", "Favorites"],
    ["t", "Other foods"],
  ]);
  expect(pickerOrder(catalog, logs, "Lunch")[0].id).toBe("s");
  expect(pickerOrder(catalog, logs.slice(1), "Breakfast")[0].id).toBe("p");
  expect(rankFoods(catalog, logs)[0].id).toBe("s");
});
