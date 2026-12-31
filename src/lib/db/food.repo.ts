import { addDays } from "../dates";
import { db } from "./db";
import { getDataGeneration } from "./data-generation";
import { recipeValues, emptyNutrients } from "../nutrition/nutrients";
import { validFoodData } from "../nutrition/validate";
import type { TFood, TFoodEntry } from "../nutrition/food.types";

async function assertGeneration(generation: number) {
  if (generation !== (await getDataGeneration())) throw Error("Data replaced. Reopen the journal.");
}

export const listFoods = () => db.foods.toArray();
export const journalOn = (date: string) => db.foodLog.where("date").equals(date).toArray();
export const recentFoods = () => db.foodLog.orderBy("createdAt").reverse().toArray();

export const saveFood = (food: TFood, generation: number) =>
  db.transaction("rw", db.foods, db.foodVersions, db.meta, async () => {
    await assertGeneration(generation);
    const previous = await db.foods.get(food.id);
    if ((previous?.revision ?? 0) !== food.revision || (previous && food.kind !== previous.kind)) {
      throw Error("This food changed. Reopen it before saving.");
    }
    const items = await db.foods.toArray();
    const next = { ...food, name: food.name.trim(), revision: food.revision + 1 };
    if (previous && (previous.basis ?? "g") !== (food.basis ?? "g"))
      throw Error("Duplicate the product to use a different label basis.");
    const changed =
      !previous ||
      JSON.stringify(previous.ingredients) !== JSON.stringify(next.ingredients) ||
      previous.yieldGrams !== next.yieldGrams;
    if (next.kind === "recipe" && changed) {
      next.ingredients = next.ingredients.map((p) => {
        const source = items.find((f) => f.id === p.ref);
        if (!source || source.archived) throw Error("Review ingredients before saving.");
        return { ...p, sourceVersion: source.revision };
      });
      next.nutrients = recipeValues(food.ingredients, items, food.yieldGrams ?? 0);
    }
    if (next.kind === "meal") {
      if (changed && next.ingredients.some((p) => !items.some((item) => item.id === p.ref && !item.archived)))
        throw Error("Review archived meal items before saving.");
      next.nutrients = emptyNutrients();
    }
    if (!validFoodData([...items.filter((row) => row.id !== next.id), next], []))
      throw Error("Check the name, nutrients, ingredients and portions.");
    await db.foodVersions.add(next);
    await db.foods.put(next);
    return next;
  });

export const savePortions = (
  rows: TFoodEntry[],
  generation: number,
  options?: { emptyMeal: true; source?: TFoodEntry[] },
) =>
  db.transaction("rw", [db.foods, db.foodLog, db.foodVersions, db.meta], async () => {
    await assertGeneration(generation);
    const definitions = await db.foods.toArray();
    if (
      !rows.length ||
      !validFoodData(
        definitions,
        rows.map((row) => ({ ...row, revision: row.revision + 1 })),
      )
    )
      throw Error("Check the portion, date and meal.");
    const existing = await db.foodLog.bulkGet(rows.map((r) => r.id));
    if (
      existing.every(
        (old, i) =>
          old &&
          old.revision === rows[i].revision + 1 &&
          JSON.stringify({ ...old, revision: 0 }) === JSON.stringify({ ...rows[i], revision: 0 }),
      )
    )
      return;
    if (options?.emptyMeal) {
      const { date, section } = rows[0];
      if (
        rows.some(
          (r) =>
            r.revision ||
            r.date !== date ||
            r.section !== section ||
            !definitions.some((f) => f.id === r.ref && !f.archived),
        )
      )
        throw Error("Review unavailable meal items.");
      if (options.source) {
        const previous = (await journalOn(addDays(date, -1))).filter((r) => r.section === section);
        if (
          !previous.length ||
          previous.length !== options.source.length ||
          options.source.some((row) => !previous.some((r) => JSON.stringify(r) === JSON.stringify(row)))
        )
          throw Error("Yesterday’s meal changed. Reopen the journal.");
      }
      if ((await journalOn(date)).some((r) => r.section === section))
        throw Error("This meal already has entries. Reopen the journal.");
    }
    if (existing.some((old, i) => (old?.revision ?? 0) !== rows[i].revision))
      throw Error("This entry changed. Reopen it.");
    for (const row of rows) {
      if (
        row.templateId &&
        !row.revision &&
        definitions.some((f) => f.archived && (f.id === row.templateId || f.id === row.ref))
      )
        throw Error("A template item is archived. Review the template.");
      if (row.unresolved) throw Error("This source is unavailable.");
      if (row.sourceVersion !== undefined) {
        const version = await db.foodVersions.get([row.ref, row.sourceVersion]);
        if (!version || JSON.stringify(version.nutrients) !== JSON.stringify(row.snapshot))
          throw Error("Nutrition changed. Reopen this entry.");
      }
    }
    const next = rows.map((row, i) => {
      const old = existing[i];
      if (
        old &&
        (old.ref !== row.ref ||
          old.templateId !== row.templateId ||
          old.batch !== row.batch ||
          old.createdAt !== row.createdAt)
      )
        throw Error("Entry identity changed.");
      if (old && old.ref === row.ref && JSON.stringify(old.snapshot) !== JSON.stringify(row.snapshot)) {
        throw Error("Keep the saved nutrients when editing a portion.");
      }
      return { ...row, revision: row.revision + 1 };
    });
    await db.foodLog.bulkPut(next);
  });

async function portionSource(record: TFoodEntry) {
  return record.sourceVersion === undefined
    ? db.foods.get(record.ref)
    : db.foodVersions.get([record.ref, record.sourceVersion]);
}

export const removePortion = (record: TFoodEntry, generation: number) =>
  db.transaction("rw", db.foodLog, db.meta, db.foods, db.foodVersions, async () => {
    await assertGeneration(generation);
    const saved = await db.foodLog.get(record.id);
    if (!saved || JSON.stringify(saved) !== JSON.stringify(record))
      throw Error("This entry changed. Reopen it.");
    const source = await portionSource(saved);
    await db.foodLog.delete(saved.id);
    return { generation, record: saved, source };
  });

export const restorePortion = ({ record, generation, source }: Awaited<ReturnType<typeof removePortion>>) =>
  db.transaction("rw", db.foodLog, db.meta, db.foods, db.foodVersions, async () => {
    if (generation !== (await getDataGeneration()) || (await db.foodLog.get(record.id))) return false;
    if (JSON.stringify(source) !== JSON.stringify(await portionSource(record))) return false;
    await db.foodLog.add(record);
    return true;
  });

export function undoFoodAdd(rows: TFoodEntry[], generation: number) {
  return db.transaction("rw", db.foodLog, db.meta, async () => {
    if (!rows.length || generation !== (await getDataGeneration()) || rows.some((row) => row.revision !== 0))
      return false;
    const ids = rows.map((r) => r.id);
    const current = await db.foodLog.bulkGet(ids);
    if (
      current.some(
        (entry, i) => !entry || JSON.stringify(entry) !== JSON.stringify({ ...rows[i], revision: 1 }),
      )
    )
      return false;
    await db.foodLog.bulkDelete(ids);
    return true;
  });
}
