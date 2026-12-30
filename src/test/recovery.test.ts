import { startWorkout, saveWorkout } from "../lib/db/workout.repo";
import { db, getDataGeneration, savePresets, setProteinGoal } from "../lib/db";
import { copyRow } from "../lib/workout/draft";
import { saveFood, savePortions } from "../lib/db/food.repo";
import { snapshotPortion } from "../lib/nutrition/nutrients";
import { startPortion, blankFood } from "../lib/nutrition/entry";
import { defaults } from "../lib/timer/rounds";
import Dexie, { cmp } from "dexie";
import { beforeEach, expect, it } from "vitest";
import { exportData, parseBackup, restoreBackup, serializeBackup } from "../lib/backup";
import { setAppearance, FitDatabase } from "../lib/db";
import { resetDatabase } from "./db-test-utils";
import { syntheticJournal } from "./redesign-fixture";

beforeEach(resetDatabase);

it("preserves the full synthetic journal and rolls back a failed replacement", async () => {
  const backup = syntheticJournal();
  const parsed = parseBackup(serializeBackup(backup));
  if (!parsed.ok) throw Error(parsed.errors.join());
  expect(parsed.counts).toMatchObject({ weightEntries: 91, exercises: 26, trainings: 65, sets: 775 });
  await restoreBackup(parsed.data);
  await setAppearance("dark");
  await db.exercises.update("x3", { group: "Activity/Cardio", pinned: true });
  await db.sets.update("s3", { durationSeconds: 3600 });
  await db.trainings.update("t3", { durationSeconds: 4800 });
  const baseline = await exportData();
  expect(baseline.data.weightEntries.find((row) => row.date === "2026-12-27")?.weightKg).toBe(85.4);
  const modified = structuredClone(baseline.data);
  modified.sets[0].note = "Different";
  expect(modified).not.toEqual(baseline.data);
  modified.settings.push(...baseline.data.settings);
  await expect(restoreBackup(modified)).rejects.toThrow();
  expect((await exportData()).data).toEqual(baseline.data);
  await resetDatabase();
  const clean = parseBackup(serializeBackup(baseline));
  if (!clean.ok) throw Error(clean.errors.join());
  await restoreBackup(clean.data);
  expect((await exportData()).data).toEqual(baseline.data);
  await db.exercises.delete("x0");
  const raw = await exportData();
  expect(raw.data.sets).toHaveLength(775);
  expect(parseBackup(serializeBackup(raw)).ok).toBe(false);
});

it.each([3, 4, 5, 6])(
  "opens a populated version %i database without changing any record",
  async (version) => {
    const old = new Dexie("fit-synthetic-upgrade");
    old.version(version).stores({
      weightEntries: "id, &date",
      exercises: "id",
      trainings: "id, date",
      sets: "id, exerciseId, trainingId, date, [exerciseId+date]",
      meta: "key",
      settings: "key",
    });
    const data = syntheticJournal().data;
    if (version >= 5) old.version(5).stores({ drafts: "key" });
    if (version >= 6) old.version(6).stores({ foods: "id", foodLog: "id, date, createdAt, batch" });
    for (const [table, records] of Object.entries(data)) await old.table(table).bulkAdd(records);
    old.close();
    const current = new FitDatabase(old.name);
    try {
      await current.open();
      for (const [table, records] of Object.entries(data)) {
        expect(await current.table(table).toArray()).toEqual(
          [...records].sort((a, b) => cmp("key" in a ? a.key : "id" in a ? a.id : a.date, "key" in b ? b.key : "id" in b ? b.id : b.date)),
        );
      }
    } finally {
      await current.delete();
    }
  },
);

it("restores every user store together and rejects a replaced journal's stale writes", async () => {
  const legacy = parseBackup(serializeBackup(syntheticJournal()));
  if (!legacy.ok) throw Error(legacy.errors.join());
  await restoreBackup(legacy.data);
  const generation = await getDataGeneration();
  await setProteinGoal(125);
  await savePresets([defaults]);
  const date = "2026-12-27";
  const draft = await startWorkout(date);
  draft.blocks.push({
    id: "active-press",
    name: "Bench press",
    exerciseId: "x0",
    metric: "reps_weight",
    rows: [{ ...copyRow(), load: "72," }],
  });
  const stored = await saveWorkout(draft, generation);
  const product = await saveFood(
    { ...blankFood("product", "Curd"), nutrients: { kcal: 150, protein: 12, carbs: null, fat: 0 } },
    generation,
  );
  const rows = startPortion([snapshotPortion(product, 75), snapshotPortion(product, 100)], date, "Lunch");
  await savePortions(rows, generation);
  const file = await exportData();
  expect(file.schemaVersion).toBe(10);
  const parsed = parseBackup(serializeBackup(file));
  if (!parsed.ok) throw Error(parsed.errors.join());
  expect(parsed.counts).toMatchObject({ drafts: 1, foods: 1, foodLog: 2 });
  const lateFailure = structuredClone(file.data);
  lateFailure.foodLog!.push(lateFailure.foodLog![0]);
  await expect(restoreBackup(lateFailure)).rejects.toThrow();
  expect((await exportData()).data).toEqual(file.data);
  expect(await getDataGeneration()).toBe(generation);
  await restoreBackup(parsed.data);
  expect((await exportData()).data).toEqual(file.data);
  await expect(saveWorkout(stored, generation)).rejects.toThrow();
  await expect(savePortions(rows, generation)).rejects.toThrow();
  expect((await exportData()).data).toEqual(file.data);
});

it.each([5, 6, 7] as const)(
  "reads version %i and refuses data from a later writer",
  async (schemaVersion) => {
    const backup = syntheticJournal();
    const data = {
      ...backup.data,
      ...(schemaVersion >= 6 ? { drafts: [] } : {}),
      ...(schemaVersion >= 7 ? { foods: [], foodLog: [] } : {}),
    };
    data.exercises[0] = { ...data.exercises[0], pinned: true };
    const source = { ...backup, schemaVersion, data };
    const result = parseBackup(serializeBackup(source));
    if (!result.ok) throw Error(result.errors.join());
    expect(result.data).toMatchObject(data);
    const future =
      schemaVersion === 5
        ? { drafts: [] }
        : schemaVersion === 6
          ? { foods: [], foodLog: [] }
          : { settings: [...data.settings, { key: "presets" as const, value: [defaults] }] };
    expect(parseBackup(serializeBackup({ ...source, data: { ...data, ...future } })).ok).toBe(false);
  },
);
