import { getDateKey, parseDateKey } from "../dates";
import { changeSchedule, validBreaks, type TPlanChange } from "../nutrition/breaks";
import { db } from "./db";
import { getDataGeneration } from "./data-generation";

const tables = [db.foodDays, db.foodBreaks, db.meta];

async function snapshot() {
  const [flags, breaks, generation] = await Promise.all([
    db.foodDays.toArray(),
    db.foodBreaks.toArray(),
    getDataGeneration(),
  ]);
  return { incomplete: new Set(flags.map((f) => f.date)), breaks, generation };
}

export type TFoodSchedule = Awaited<ReturnType<typeof snapshot>>;

export function readSchedule() {
  return db.transaction("r", tables, snapshot);
}

export function saveSchedule(expected: TFoodSchedule, change: TPlanChange, confirmed = false) {
  return db.transaction("rw", tables, async () => {
    const current = await snapshot();
    if (
      current.generation !== expected.generation ||
      current.incomplete.size !== expected.incomplete.size ||
      [...current.incomplete].some((date) => !expected.incomplete.has(date)) ||
      JSON.stringify(current.breaks) !== JSON.stringify(expected.breaks)
    )
      throw Error("The schedule changed. Reopen this day.");

    if (change.kind !== "range" && !parseDateKey(change.date)) throw Error("Check the date.");
    if (change.kind === "cancel" && change.date !== getDateKey(new Date()))
      throw Error("The date changed. Reopen this day.");
    const next = changeSchedule(current.breaks, change, confirmed);
    if (!validBreaks(next)) throw Error("Check the break dates.");

    if (change.kind === "day" && change.mode !== "Not tracking") {
      if (change.mode === "Incomplete") await db.foodDays.put({ date: change.date, incomplete: true });
      else await db.foodDays.delete(change.date);
    }
    const ids = new Set(next.map((row) => row.id));
    await db.foodBreaks.bulkDelete(current.breaks.filter((row) => !ids.has(row.id)).map((row) => row.id));
    await db.foodBreaks.bulkPut(next.filter((row) => !current.breaks.includes(row)));
  });
}

export async function markFoodDay(date: string, incomplete: boolean, expected: boolean, generation: number) {
  const current = await readSchedule();
  if (current.generation !== generation || current.incomplete.has(date) !== expected)
    throw Error("The journal changed. Reopen this day.");
  await saveSchedule(current, { kind: "day", date, mode: incomplete ? "Incomplete" : "Automatic" });
}
