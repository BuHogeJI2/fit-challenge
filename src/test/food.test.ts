import { mealTemplate, startPortion } from "../lib/nutrition/entry";
import { usualRows } from "../lib/nutrition/serving";
import { undoFoodAdd } from "../lib/db/food.repo";
import Dexie from "dexie";
import { beforeEach, expect, it, vi } from "vitest";
import { getDataGeneration, db } from "../lib/db";
import { listFoods, saveFood, savePortions, removePortion, restorePortion } from "../lib/db/food.repo";
import {
  convertGrams,
  dailyNutrition,
  recipeValues,
  snapshotPortion,
  sumPortions,
} from "../lib/nutrition/nutrients";
import type { TFood, TFoodEntry } from "../lib/nutrition/food.types";
import { exportData, parseBackup, restoreBackup, serializeBackup } from "../lib/backup";
import { resetDatabase } from "./db-test-utils";

beforeEach(resetDatabase);
const product: TFood = {
  id: "egg",
  kind: "product",
  name: "Egg",
  brand: "",
  usual: 50,
  gramsPerUnit: 50,
  unit: "egg",
  archived: false,
  revision: 0,
  ingredients: [],
  yieldGrams: null,
  nutrients: { protein: 12, kcal: 150, carbs: null, fat: 0 },
};
const parts = [{ ref: "egg", grams: 200 }];
const create = async () => {
  const generation = await getDataGeneration();
  const first = await saveFood(product, generation);
  const recipe = await saveFood(
    { ...product, id: "dish", kind: "recipe", ingredients: parts, yieldGrams: 150 },
    generation,
  );
  const item: TFoodEntry = {
    ...snapshotPortion(recipe, 75),
    id: "serving",
    date: "2026-03-10",
    section: "Dinner",
    createdAt: new Date().toISOString(),
    batch: null,
    revision: 0,
  };
  await savePortions([item], generation);
  return { first, recipe, item, generation };
};

it("uses the cooked yield and freezes the label at logging time", async () => {
  const { first, recipe, item, generation } = await create();
  expect(recipe.nutrients).toEqual({ kcal: 200, protein: 16, carbs: null, fat: 0 });
  expect(sumPortions([item])).toMatchObject({ kcal: 150, protein: 12, carbs: null, fat: 0 });
  expect(convertGrams(1.5, 50)).toBe(75);
  expect(() => convertGrams(1, null)).toThrow();
  expect(() => recipeValues(parts, [first], 0)).toThrow();
  await saveFood({ ...first, nutrients: { ...first.nutrients, kcal: 900 } }, generation);
  await saveFood({ ...recipe, name: "New definition" }, generation);
  await savePortions([item], generation);
  const file = await exportData();
  expect(file.data.foodLog).toHaveLength(1);
  const parsed = parseBackup(serializeBackup(file));
  if (!parsed.ok) throw Error(parsed.errors.join());
  const undo = await removePortion(parsed.data.foodLog![0], generation);
  await restoreBackup(parsed.data);
  expect(await restorePortion(undo)).toBe(false);
  const stored = (await db.foodLog.toArray())[0];
  await savePortions([{ ...stored, grams: 50 }], await getDataGeneration());
  expect(dailyNutrition(await db.foodLog.toArray(), null).values).toMatchObject({ kcal: 100, protein: 8 });
});

it("validates a whole file and rolls back an interrupted meal", async () => {
  const { item, generation } = await create();
  const file = await exportData();
  for (const grams of [-1, 0, Infinity]) {
    expect(
      parseBackup(
        serializeBackup({ ...file, data: { ...file.data, foodLog: [{ ...item, grams, revision: 1 }] } }),
      ).ok,
    ).toBe(false);
  }
  expect(parseBackup(serializeBackup({ ...file, data: { ...file.data, foods: [] } })).ok).toBe(false);
  const table = db.foodLog;
  const fail = vi.spyOn(table, "bulkPut").mockImplementationOnce((records) =>
    Dexie.Promise.resolve().then(async () => {
      await table.put(records[0]);
      throw Error("Storage full");
    }),
  );
  const meal = [
    { ...item, id: "a", batch: "pair" },
    { ...item, id: "b", batch: "pair" },
  ];
  await expect(savePortions(meal, generation)).rejects.toThrow("Storage full");
  fail.mockRestore();
  expect(await table.count()).toBe(1);
  await savePortions(meal, generation);
  expect(await table.count()).toBe(3);
  expect(await listFoods()).toHaveLength(2);
});

it("applies independent breakfast templates and refuses partial or stale undo", async () => {
  const foods = await Promise.all(
    [
      [420, 37.5],
      [120, 12],
      [46, 0.6],
    ].map(([kcal, protein], i) =>
      saveFood({ ...product, id: "f" + i, nutrients: { ...product.nutrients, kcal, protein } }, 0),
    ),
  );
  const date = "2026-12-20";
  const rows = startPortion(
    foods.map((f) => snapshotPortion(f, 100)),
    date,
    "Breakfast",
  );
  const meal = await saveFood(mealTemplate(rows, "Breakfast"), 0);
  const apply = () => startPortion(usualRows(meal, foods), date, "Breakfast", meal.id);
  const first = apply(),
    second = apply();
  expect(sumPortions(first)).toMatchObject({ kcal: 586, protein: 50.1 });
  expect(first[0].batch).not.toBe(second[0].batch);
  await savePortions(first, 0);
  await savePortions(first, 0);
  await savePortions(second, 0);
  expect(await db.foodLog.count()).toBe(6);
  const stored = await db.foodLog.get(first[0].id);
  await savePortions([{ ...stored!, section: "Snack" }], 0);
  expect(await undoFoodAdd(first, 0)).toBe(false);
  expect(await undoFoodAdd(second, 0)).toBe(true);
  expect(await db.foodLog.count()).toBe(3);
  const parsed = parseBackup(serializeBackup(await exportData()));
  if (!parsed.ok) throw Error(parsed.errors.join());
  await restoreBackup(parsed.data);
  expect((await db.foodLog.toArray()).every((x) => x.templateId === meal.id)).toBe(true);
  expect(startPortion(rows.slice(0, 1), date, "Snack", meal.id)[0].batch).toBeTruthy();
  await saveFood({ ...foods[0], archived: true }, await getDataGeneration());
  await expect(savePortions(apply(), await getDataGeneration())).rejects.toThrow("archived");
});

it("rechecks a custom meal across New Year inside the write", async () => {
  const { generation, item } = await create();
  const source = { ...item, date: "2026-12-31", section: "After training" };
  const make = () => startPortion([source], "2027-01-01", source.section);
  const first = make();
  await savePortions(first, generation, { emptyMeal: true });
  await savePortions(first, generation, { emptyMeal: true });
  await expect(savePortions(make(), generation, { emptyMeal: true })).rejects.toThrow("already has entries");
  expect(await db.foodLog.where("date").equals("2027-01-01").count()).toBe(1);
});
