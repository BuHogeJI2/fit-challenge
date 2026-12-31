import { db, getDataGeneration } from "../lib/db";
import { resetDatabase } from "./db-test-utils";
import { exportData, restoreBackup, parseBackup, serializeBackup } from "../lib/backup";
import { commitCorrection, readFoodState, undoCorrection } from "../lib/db/corrections.repo";
import { removePortion, restorePortion, savePortions } from "../lib/db/food.repo";
import { startPortion } from "../lib/nutrition/entry";
import { vi } from "vitest";

import { it, expect } from "vitest";
import { checkedRecipe, previewCorrection } from "../lib/nutrition/corrections";
import { legacyFoodJournal } from "./legacy-food-fixture";
import { correctionFixture } from "./correction-fixture";
import type { TFoodState } from "../lib/nutrition/food.types";
import { sumPortions } from "../lib/nutrition/nutrients";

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
it("recomputes each recipe with its own yield and rejects cyclic ingredients", () => {
  const { foods, foodLog } = legacyFoodJournal().data;
  const linked = foods.map((food) =>
    food.kind === "recipe"
      ? { ...food, ingredients: [{ ref: "p", grams: 250, sourceVersion: 2 }], yieldGrams: food.id === "r" ? 250 : 125 }
      : food,
  );
  const state = {
    foods: linked,
    foodVersions: linked,
    foodLog: ["r", "s"].map((ref) => ({ ...foodLog[0], id: ref, ref, sourceVersion: 2 })),
  };
  const nutrition = { ...foods[0].nutrients, kcal: 180 };
  const impact = previewCorrection(state, "p", nutrition);
  expect(impact.dependent.sort()).toEqual(["r", "s"]);
  expect(impact.after.foodLog.map((row) => row.snapshot.kcal)).toEqual([180, 360]);

  const cyclic = linked.map((food) => food.kind === "recipe"
    ? { ...food, ingredients: [{ ref: food.id === "r" ? "s" : "r", grams: 100, sourceVersion: 2 }] }
    : food);
  expect(() => previewCorrection({ ...state, foods: cyclic }, "p", nutrition)).toThrow(/links/);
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
  expect((await db.corrections.get("update"))?.dates).toEqual(impact.dates);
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

it("reviews a changed yield with metadata, preserves old quantities and undoes after restore", async () => {
  await resetDatabase();
  const data = legacyFoodJournal().data;
  const product = data.foods[0];
  const recipe = {
    ...data.foods[2],
    id: "dish",
    kind: "recipe" as const,
    archived: false,
    ingredients: [{ ref: product.id, grams: 250, sourceVersion: product.revision }],
    yieldGrams: 250,
  };
  await db.foods.bulkAdd([product, recipe]);
  await db.foodVersions.bulkAdd([product, recipe]);
  const row = {
    ...data.foodLog[0],
    grams: 150,
    ref: "dish",
    sourceVersion: recipe.revision,
    snapshot: recipe.nutrients,
  };
  await db.foodLog.add(row);
  const state = await readFoodState();
  const draft = { ...recipe, yieldGrams: 200, name: "Updated", usual: 100 };
  const impact = previewCorrection(state, "dish", recipe.nutrients, draft);
  expect(impact.dates[0].before.kcal).toBe(252);
  expect(impact.dates[0].after.kcal).toBe(315);
  expect(impact.after.foodLog[0].grams).toBe(150);
  expect(() =>
    previewCorrection(state, "dish", recipe.nutrients, {
      ...draft,
      ingredients: [{ ref: "dish", grams: 50 }],
    }),
  ).toThrow();
  expect(() => previewCorrection(state, "dish", recipe.nutrients, { ...draft, yieldGrams: 0 })).toThrow();
  await commitCorrection(impact, 0, "yield");
  const file = await exportData();
  const parsed = parseBackup(serializeBackup(file));
  if (!parsed.ok) throw Error(parsed.errors.join());
  await restoreBackup(parsed.data);
  expect((await db.foods.get("dish"))?.name).toBe("Updated");
  expect(await undoCorrection("yield", await getDataGeneration())).toBe(true);
  expect(await db.foodLog.get(row.id)).toMatchObject({ ...row, revision: row.revision + 2 });
  expect(await db.foods.get("dish")).toMatchObject({ ...recipe, revision: recipe.revision + 2 });
  expect(parseBackup(serializeBackup(await exportData())).ok).toBe(true);
});

it("protects repeats of a corrected historical version from stale Undo", async () => {
  const change = await setup();
  await commitCorrection(change, 0, "change");
  const earlier = change.after.foodLog.find((r) => r.sourceVersion === 1)!;
  const copy = startPortion([earlier], "2026-12-21", "Breakfast");
  await savePortions(copy, 0);
  const snapshot = await readFoodState();
  expect(await undoCorrection("change", 0)).toBe(false);
  expect(await readFoodState()).toEqual(snapshot);

  const deleted = await removePortion((await db.foodLog.get(copy[0].id))!, 0);
  expect(await undoCorrection("change", 0)).toBe(true);
  expect(await restorePortion(deleted)).toBe(false);
  expect(await db.foodLog.get(copy[0].id)).toBeUndefined();
  expect((await db.foodLog.get(earlier.id))?.snapshot.kcal).toBe(160);
});

it("restores a deleted entry only once while its source is unchanged", async () => {
  const change = await setup();
  const deleted = await removePortion(change.before.foodLog[0], 0);
  expect(await restorePortion(deleted)).toBe(true);
  expect(await restorePortion(deleted)).toBe(false);
  expect(await db.foodLog.get(deleted.record.id)).toEqual(deleted.record);
});

it("keeps the recorded ingredient label for changed amounts and cooked yield", () => {
  const data = legacyFoodJournal().data;
  const product = data.foods[0];
  const earlier = { ...product, revision: 1, nutrients: { ...product.nutrients, kcal: 160 } };
  const draft = {
    ...data.foods[2],
    ingredients: [{ ref: product.id, grams: 150, sourceVersion: 1 }],
    yieldGrams: 120,
  };
  const state = { foods: data.foods, foodVersions: [...data.foods, earlier] };
  expect(checkedRecipe(state, draft).nutrients.kcal).toBe(200);
  expect(() => checkedRecipe({ ...state, foodVersions: data.foods }, draft)).toThrow(
    "Missing ingredient version",
  );
});
