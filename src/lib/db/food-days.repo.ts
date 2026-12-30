import { parseDateKey } from "../dates";
import { getDataGeneration } from "./data-generation";
import { db } from "./db";

export function markFoodDay(date: string, incomplete: boolean, expected: boolean, generation: number) {
  return db.transaction("rw", db.foodDays, db.foodLog, db.meta, async () => {
    if (
      !parseDateKey(date) ||
      generation !== (await getDataGeneration()) ||
      !!(await db.foodDays.get(date)) !== expected
    )
      throw Error("The journal changed. Reopen this day.");
    if (!incomplete) return db.foodDays.delete(date);
    if (!(await db.foodLog.where("date").equals(date).count())) throw Error("Choose a day with logged food.");
    await db.foodDays.put({ date, incomplete: true });
  });
}
