import { db, getDataGeneration } from "../lib/db";
import { resetDatabase } from "./db-test-utils";
import { exportData, restoreBackup, parseBackup, serializeBackup } from "../lib/backup";
import { commitCorrection, readFoodState, undoCorrection } from "../lib/db/corrections.repo";
import { vi } from "vitest";

import { it, expect } from "vitest";
import { previewCorrection } from "../lib/nutrition/corrections";
import { legacyFoodJournal } from "./legacy-food-fixture";
import type { TFood, TFoodEntry, TFoodState } from "../lib/nutrition/food.types";
import { sumPortions } from "../lib/nutrition/nutrients";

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
export function review(state: TFoodState) {
  return previewCorrection(state, "label", {
    ...state.foods.find((f) => f.id === "label")!.nutrients,
    kcal: 180,
  });
}
it("previews all linked labels with no writes or changes to protein", () => {
  const data = correctionFixture(),
    copy = structuredClone(data);
  const impact = review(data);
  expect(impact.dates.map((d) => [d.before.kcal, d.after.kcal])).toEqual([
    [1288, 1336],
    [320, 360],
  ]);
  expect(impact.dates[0].meals[0].after.kcal).toBe(616);
  expect(impact.dates[0].after.protein).toBe(108.6);
  expect(impact.after.foodLog.map((r) => sumPortions([r]).kcal)).toEqual([450, 270, 360]);
  expect(data).toEqual(copy);
});
it("recomputes shared ingredients using recorded versions and skips unknown history", () => {
  const data = legacyFoodJournal().data;
  const foods = data.foods.map((f) =>
    f.kind === "recipe" ? { ...f, ingredients: [{ ref: "p", grams: 250, sourceVersion: 2 }] } : f,
  );
  const base = { ...data.foodLog[0], snapshot: data.foods[0].nutrients, sourceVersion: 2 };
  const state = {
    foods,
    foodVersions: foods,
    foodLog: [data.foodLog[0], { ...base, id: "a" }, { ...base, id: "b", ref: "s" }],
  };
  const impact = previewCorrection(state, "p", { ...base.snapshot, kcal: 180 });
  expect(impact.skipped.map((r) => r.entry.id)).toEqual(["l0"]);
  expect(impact.after.foodLog.map((r) => r.snapshot.kcal)).toEqual([180, 180]);
});
async function setup() {
  await resetDatabase();
  const data = correctionFixture();
  await db.foods.bulkAdd(data.foods);
  await db.foodLog.bulkAdd(data.foodLog);
  await db.foodVersions.bulkAdd(data.foodVersions);
  return review(await readFoodState());
}
it("saves once and restores a correction on a fresh install", async () => {
  const impact = await setup();
  await commitCorrection(impact, 0, "update");
  await commitCorrection(impact, 0, "update");
  expect(await db.corrections.count()).toBe(1);
  const file = await exportData();
  const parsed = parseBackup(serializeBackup(file));
  if (!parsed.ok) throw Error(parsed.errors.join());
  await restoreBackup(parsed.data);
  expect(await undoCorrection("update", 0)).toBe(false);
  expect(await undoCorrection("update", await getDataGeneration())).toBe(true);
  expect((await db.foodLog.toArray()).map((r) => r.snapshot.kcal)).toEqual([168, 168, 160, 166, 450]);
  expect(await undoCorrection("update", await getDataGeneration())).toBe(false);
});
it("refuses stale previews and stale undo and rolls back a late failure", async () => {
  const impact = await setup();
  const before = await readFoodState();
  const fail = vi.spyOn(db.corrections, "add").mockRejectedValueOnce(Error("Storage full"));
  await expect(commitCorrection(impact, 0, "retry")).rejects.toThrow("Storage full");
  fail.mockRestore();
  expect(await readFoodState()).toEqual(before);
  await db.foodLog.add({ ...before.foodLog[0], id: "later" });
  await expect(commitCorrection(impact, 0, "retry")).rejects.toThrow();
  await commitCorrection(review(await readFoodState()), 0, "retry");
  await db.foodLog.update("later", { grams: 999 });
  expect(await undoCorrection("retry", 0)).toBe(false);
  expect((await db.foodLog.get("later"))?.grams).toBe(999);
});
