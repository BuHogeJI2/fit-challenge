import type { TPortionDraft, TFoodBreak, TFoodDay, TCorrection, TFood, TFoodEntry } from "../nutrition/food.types";
import type { TDraft } from "../workout/workout.types";
import Dexie, { type EntityTable, type Transaction } from "dexie";
import type {
  TDatabaseNotice,
  TExercise,
  TMetaRecord,
  TProgressView,
  TSet,
  TSettingRecord,
  TTraining,
  TWeightEntry,
} from "./db.types";
import { groupLegacySets } from "./legacy-trainings";
import { createId } from "./record-fields";

export const DATABASE_NAME = "fit";

export const DEFAULT_PROGRESS_VIEW: TProgressView = "total";

type TStoredSet = Omit<TSet, "trainingId"> & { trainingId?: string };

const linkSetsToTrainings = async (transaction: Transaction) => {
  const setsTable = transaction.table<TStoredSet, string>("sets");
  const trainingsTable = transaction.table<TTraining, string>("trainings");
  const legacySets = await setsTable.toArray();
  const grouped = groupLegacySets(legacySets, createId);

  await trainingsTable.bulkAdd(grouped.trainings);
  await setsTable.bulkPut(grouped.sets);

  const trainingDates = new Map(grouped.trainings.map((training) => [training.id, training.date]));
  const linked = await setsTable.toArray();
  const isComplete =
    linked.length === legacySets.length &&
    linked.every((set) => set.trainingId !== undefined && trainingDates.get(set.trainingId) === set.date);
  if (!isComplete) {
    // Throwing aborts the upgrade, so the database stays at the old version.
    throw new Error("Linking sets to trainings did not complete. Nothing was changed.");
  }
};

export class FitDatabase extends Dexie {
  weightEntries!: EntityTable<TWeightEntry, "id">;
  exercises!: EntityTable<TExercise, "id">;
  sets!: EntityTable<TSet, "id">;
  trainings!: EntityTable<TTraining, "id">;
  settings!: EntityTable<TSettingRecord, "key">;
  foods!: EntityTable<TFood, "id">;
  portionDrafts!: EntityTable<TPortionDraft, "id">;
  foodBreaks!: EntityTable<TFoodBreak, "id">;
  foodDays!: EntityTable<TFoodDay, "date">;
  foodLog!: EntityTable<TFoodEntry, "id">;
  foodVersions!: Dexie.Table<TFood, [string, number]>;
  corrections!: EntityTable<TCorrection, "id">;
  drafts!: EntityTable<TDraft, "key">;
  meta!: EntityTable<TMetaRecord, "key">;

  constructor(name = DATABASE_NAME) {
    super(name);

    this.version(1).stores({
      weightEntries: "id, &date",
      exercises: "id",
      sets: "id, exerciseId, date, [exerciseId+date]",
      settings: "key",
      meta: "key",
    });

    this.version(2).upgrade((transaction) =>
      transaction
        .table<TExercise>("exercises")
        .toCollection()
        .modify((exercise) => {
          exercise.progressView ??= DEFAULT_PROGRESS_VIEW;
        }),
    );

    this.version(3)
      .stores({
        sets: "id, exerciseId, trainingId, date, [exerciseId+date]",
        trainings: "id, date",
      })
      .upgrade(linkSetsToTrainings);

    this.version(4).stores({});
    this.version(5).stores({ drafts: "key" });
    this.version(6).stores({ foods: "id", foodLog: "id, date, createdAt, batch" });
    this.version(7).stores({});
    this.version(8)
      .stores({
        foodVersions: "[id+revision], id",
        corrections: "id, source",
        foodLog: "id, date, createdAt, batch, ref, templateId",
      })
      .upgrade(async (tx) => {
        const foods = await tx.table("foods").toArray();
        await tx.table("foodVersions").bulkAdd(foods);
        const ids = new Set(foods.map((row) => row.id));
        await tx
          .table("foodLog")
          .toCollection()
          .modify((row) => {
            if (!ids.has(row.ref)) row.unresolved = true;
          });
      });
    this.version(9).stores({ foodDays: "date" });
    this.version(10).stores({ portionDrafts: "id" });
    this.version(11).stores({ foodBreaks: "id" });
  }
}

export const db = new FitDatabase();

let databaseNotice: TDatabaseNotice | null = null;
const noticeListeners = new Set<(notice: TDatabaseNotice) => void>();

const announce = (notice: TDatabaseNotice) => {
  databaseNotice = notice;
  noticeListeners.forEach((listener) => listener(notice));
};

// Dexie's own handler closes this connection so the other window can
// upgrade; this only tells the screens why the data stopped loading.
db.on("versionchange", (event) => {
  if (event.newVersion !== null && event.newVersion > event.oldVersion) {
    announce("updated_elsewhere");
  }
});

db.on("blocked", (event) => {
  if (event.newVersion !== null && event.newVersion > event.oldVersion) {
    announce("upgrade_blocked");
  }
});

// A blocked upgrade is over once the database opens; screens mounted later
// must not show it again.
db.on(
  "ready",
  () => {
    if (databaseNotice === "upgrade_blocked") databaseNotice = null;
  },
  true,
);

/** Returns the latest database notice, or null when there was none. */
export const getDatabaseNotice = () => databaseNotice;

/**
 * Calls `listener` when another window upgrades the database or an old
 * window blocks this window's upgrade. Returns the unsubscribe function.
 */
export const subscribeDatabaseNotice = (listener: (notice: TDatabaseNotice) => void) => {
  noticeListeners.add(listener);
  return () => {
    noticeListeners.delete(listener);
  };
};
