import { validBreaks } from "../nutrition/breaks";
import { parseDateKey } from "../dates";
import { bumpDataGeneration, db } from "../db";
import type { TBackupData, TBackupFile } from "./backup.types";

const dataTables = () => [
  db.weightEntries,
  db.exercises,
  db.trainings,
  db.sets,
  db.settings,
  db.drafts,
  db.foods,
  db.foodLog,
  db.foodVersions,
  db.corrections,
  db.foodDays,
  db.portionDrafts,
  db.foodBreaks,
];

export const exportData = (): Promise<TBackupFile> =>
  db.transaction("r", dataTables(), async () => {
    const [
      weightEntries,
      exercises,
      trainings,
      sets,
      settings,
      drafts,
      foods,
      foodLog,
      foodVersions,
      corrections,
      foodDays,
      portionDrafts,
      foodBreaks,
    ] = await Promise.all([
      db.weightEntries.toArray(),
      db.exercises.toArray(),
      db.trainings.toArray(),
      db.sets.toArray(),
      db.settings.toArray(),
      db.drafts.toArray(),
      db.foods.toArray(),
      db.foodLog.toArray(),
      db.foodVersions.toArray(),
      db.corrections.toArray(),
      db.foodDays.toArray(),
      db.portionDrafts.toArray(),
      db.foodBreaks.toArray(),
    ]);

    return {
      app: "fit",
      schemaVersion: 12,
      exportedAt: new Date().toISOString(),
      data: {
        weightEntries,
        exercises,
        trainings,
        sets,
        settings,
        drafts,
        foods,
        foodLog,
        foodVersions,
        corrections,
        foodDays,
        portionDrafts,
        foodBreaks,
      },
    };
  });

export const serializeBackup = (file: TBackupFile): string => JSON.stringify(file, null, 2);

export const getBackupFileName = (todayKey: string): string => {
  if (parseDateKey(todayKey) === null) throw new RangeError("Expected a valid YYYY-MM-DD date.");
  return `fit-${todayKey}.json`;
};

const clearData = async () => {
  for (const table of dataTables()) {
    await table.clear();
  }
};

export const restoreBackup = (data: TBackupData): Promise<void> =>
  db.transaction("rw", [...dataTables(), db.meta], async () => {
    if (!validBreaks(data.foodBreaks ?? [])) throw Error("Invalid nutrition breaks.");
    await clearData();
    await db.weightEntries.bulkAdd(data.weightEntries);
    await db.exercises.bulkAdd(data.exercises);
    await db.trainings.bulkAdd(data.trainings);
    await db.sets.bulkAdd(data.sets);
    await db.settings.bulkAdd(data.settings);
    await db.drafts.bulkAdd(data.drafts ?? []);
    await db.foods.bulkAdd(data.foods ?? []);
    await db.foodLog.bulkAdd(data.foodLog ?? []);
    await db.foodVersions.bulkAdd(data.foodVersions ?? data.foods ?? []);
    await db.corrections.bulkAdd(data.corrections ?? []);
    await db.foodDays.bulkAdd(data.foodDays ?? []);
    await db.portionDrafts.bulkAdd(data.portionDrafts ?? []);
    await db.foodBreaks.bulkAdd(data.foodBreaks ?? []);
    await bumpDataGeneration();
  });

export const wipeAllData = (): Promise<void> =>
  db.transaction("rw", [...dataTables(), db.meta], async () => {
    await clearData();
    await bumpDataGeneration();
  });
