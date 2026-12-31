import { db } from "./db";
import { getDataGeneration } from "./data-generation";
import { savePortions } from "./food.repo";
import { same } from "../nutrition/corrections";
import type { TPortionDraft, TFoodEntry } from "../nutrition/food.types";
import { validPortionDraft } from "../nutrition/validate";

async function checkDraft(id: string, previous: TPortionDraft | undefined, generation: number) {
  if (generation !== (await getDataGeneration())) throw Error("Data replaced. Reopen the journal.");
  if (!same(previous, await db.portionDrafts.get(id)))
    throw Error("The draft changed in another window. Reopen it before editing.");
}

export function storePortionDraft(
  next: TPortionDraft,
  previous: TPortionDraft | undefined,
  generation: number,
) {
  return db.transaction("rw", db.portionDrafts, db.meta, async () => {
    await checkDraft(next.id, previous, generation);
    if (!validPortionDraft(next) || next.revision <= (previous?.revision ?? 0))
      throw Error("Invalid portion draft.");
    await db.portionDrafts.put(next);
  });
}

export function finishPortionDraft(
  original: TFoodEntry,
  previous: TPortionDraft | undefined,
  generation: number,
  entry?: TFoodEntry,
) {
  return db.transaction(
    "rw",
    [db.portionDrafts, db.foodLog, db.foods, db.foodVersions, db.meta],
    async () => {
      await checkDraft(original.id, previous, generation);
      if (entry) {
        const current = await db.foodLog.get(original.id);
        if (entry.id === original.id ? !same(current, original) : !!current || entry.revision !== 0)
          throw Error("This entry changed. Compare the saved portion.");
        if (
          previous?.value.unit === "pc" &&
          ((await db.foods.get(original.ref))?.gramsPerUnit ?? null) !== previous.sourceFactor
        )
          throw Error("Check the new amount per piece.");
        await savePortions([entry], generation);
      }
      await db.portionDrafts.delete(original.id);
    },
  );
}
