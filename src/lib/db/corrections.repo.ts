import { db } from "./db";
import { getDataGeneration } from "./data-generation";
import { now } from "./record-fields";
import type { TFoodState, TCorrection } from "../nutrition/food.types";
import { previewCorrection, same, type TImpact } from "../nutrition/corrections";
import { validFoodData, validHistory, versionKey } from "../nutrition/validate";

const tables = [db.foods, db.foodVersions, db.foodLog, db.meta, db.corrections];

async function readState(): Promise<TFoodState> {
  const [foods, foodVersions, foodLog] = await Promise.all([
    db.foods.toArray(),
    db.foodVersions.toArray(),
    db.foodLog.toArray(),
  ]);
  return { foods, foodVersions, foodLog };
}
export function readFoodState() {
  return db.transaction("r", tables, readState);
}
export function listCorrections(id: string) {
  return db.corrections.where("source").equals(id).reverse().sortBy("createdAt");
}

async function writeChanges(changes: TFoodState, record?: TCorrection) {
  await db.foodVersions.bulkPut(changes.foodVersions);
  await db.foodVersions.bulkAdd(changes.foods);
  await db.foods.bulkPut(changes.foods);
  await db.foodLog.bulkPut(changes.foodLog);
  const updated = await readState();
  if (
    !validFoodData(updated.foods, updated.foodLog) ||
    !validHistory(updated.foods, updated.foodLog, updated.foodVersions, record ? [record] : [])
  )
    throw Error("Invalid nutrition update.");
}

export function commitCorrection(impact: TImpact, generation: number, id: string) {
  return db.transaction("rw", tables, async () => {
    if (generation !== (await getDataGeneration())) throw Error("Data replaced. Reopen this entry.");
    const saved = await db.corrections.get(id);
    if (saved) {
      if (!saved.undone && same(saved.before, impact.before) && same(saved.after, impact.after)) return saved;
      throw Error("This operation has already been used.");
    }
    const actual = previewCorrection(await readState(), impact.source, impact.values, impact.draft);
    if (!same(actual, impact)) throw Error("Entries changed. Review the impact again.");
    const record: TCorrection = {
      id,
      source: actual.source,
      createdAt: now(),
      dates: actual.dates,
      before: actual.before,
      after: actual.after,
      undone: false,
    };
    await writeChanges(actual.after, record);
    await db.corrections.add(record);
    return record;
  });
}

export function canUndoCorrection(saved: TCorrection, state: TFoodState) {
  if (saved.undone) return false;
  const { before, after } = saved;
  const touched = new Set(after.foods.map((f) => versionKey(f.id, f.revision)));
  after.foodVersions.forEach((food, i) => {
    if (!same(food.nutrients, before.foodVersions[i].nutrients))
      touched.add(versionKey(food.id, food.revision));
  });
  const previousIds = new Set(after.foodLog.map((r) => r.id));
  if (
    state.foodLog.some(
      (row) =>
        !previousIds.has(row.id) &&
        row.sourceVersion !== undefined &&
        touched.has(versionKey(row.ref, row.sourceVersion)),
    )
  )
    return false;
  if (
    state.foodVersions.some((f) =>
      f.ingredients.some((p) =>
        after.foods.some((src) => p.ref === src.id && p.sourceVersion === src.revision),
      ),
    )
  )
    return false;
  if (
    after.foods.some(
      (f) =>
        !same(
          f,
          state.foods.find((old) => old.id === f.id),
        ),
    ) ||
    after.foodVersions.some(
      (f) =>
        !same(
          f,
          state.foodVersions.find((old) => old.id === f.id && old.revision === f.revision),
        ),
    ) ||
    after.foodLog.some(
      (r) =>
        !same(
          r,
          state.foodLog.find((old) => old.id === r.id),
        ),
    )
  )
    return false;
  return true;
}

export function undoCorrection(id: string, generation: number) {
  return db.transaction("rw", tables, async () => {
    const saved = await db.corrections.get(id);
    if (!saved || saved.undone || generation !== (await getDataGeneration())) return false;
    const state = await readState();
    if (!canUndoCorrection(saved, state)) return false;
    const { before } = saved;
    await writeChanges({
      foodVersions: before.foodVersions,
      foods: before.foods.map((f) => ({ ...f, revision: f.revision + 2 })),
      foodLog: before.foodLog.map((r) => ({ ...r, revision: r.revision + 2 })),
    });
    await db.corrections.update(id, { undone: true, revertedAt: now() });
    return true;
  });
}
