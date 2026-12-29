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
