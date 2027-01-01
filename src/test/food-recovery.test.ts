import Dexie from "dexie";
import { beforeEach, expect, it } from "vitest";
import { FitDatabase, db } from "../lib/db";
import { parseBackup, serializeBackup, restoreBackup, exportData } from "../lib/backup";
import { resetDatabase } from "./db-test-utils";
import { legacyFoodJournal } from "./legacy-food-fixture";

beforeEach(resetDatabase);

it("preserves v8 snapshots and incomplete workout rows across replacement and retry", async () => {
  const source = legacyFoodJournal();
  const result = parseBackup(JSON.stringify(source));
  if (!result.ok) throw Error(result.errors.join());
  await restoreBackup(result.data);
  const before = await exportData();
  expect(before.data).toMatchObject({ foodLog: source.data.foodLog, drafts: source.data.drafts });
  expect(before.data.foods).toEqual(expect.arrayContaining(source.data.foods));
  await expect(
    restoreBackup({ ...before.data, foodLog: [...source.data.foodLog, source.data.foodLog[0]] }),
  ).rejects.toThrow();
  db.close();
  await db.open();
  expect((await exportData()).data).toEqual(before.data);
  const parsed = parseBackup(serializeBackup(before));
  if (!parsed.ok) throw Error(parsed.errors.join());
  await resetDatabase();
  await restoreBackup(parsed.data);
  expect((await exportData()).data).toEqual(before.data);
});

it("opens a populated Dexie 7 journal with the original shapes", async () => {
  const old = new Dexie("fit-v7-fixture");
  old.version(7).stores({
    weightEntries: "id, &date",
    exercises: "id",
    trainings: "id, date",
    sets: "id, exerciseId, trainingId, date, [exerciseId+date]",
    settings: "key",
    meta: "key",
    drafts: "key",
    foods: "id",
    foodLog: "id, date, createdAt, batch",
  });
  const data = legacyFoodJournal().data;
  const current = new FitDatabase(old.name);
  try {
    for (const [name, rows] of Object.entries(data)) await old.table(name).bulkAdd(rows);
    old.close();
    await current.open();
    for (const [name, rows] of Object.entries(data)) {
      const saved = await current.table(name).toArray();
      expect(saved).toHaveLength(rows.length);
      for (const row of rows)
        expect(await current.table(name).get("key" in row ? row.key : "id" in row ? row.id : row.date)).toEqual(row);
    }
  } finally {
    old.close();
    await current.delete();
  }
});

it("rejects foreign versions, malformed measurements and corrupt correction records", async () => {
  const source = legacyFoodJournal();
  const result = parseBackup(JSON.stringify(source));
  if (!result.ok) throw Error(result.errors.join());
  await restoreBackup(result.data);
  const file = await exportData();
  expect(file.data.foodVersions).toHaveLength(5);
  expect(file.data.foodLog?.[0].sourceVersion).toBeUndefined();
  for (const invalid of [
    { foodVersions: [] },
    { corrections: [{ id: "bad" }] },
    { foodLog: [{ ...source.data.foodLog[0], sourceVersion: 800 }] },
    {
      foodLog: [
        {
          ...source.data.foodLog[0],
          measurement: { amount: 4, unit: "pc", basis: "g", factor: 55, resolved: 220 },
        },
      ],
    },
  ]) {
    expect(parseBackup(JSON.stringify({ ...file, data: { ...file.data, ...invalid } })).ok).toBe(false);
  }
  expect(parseBackup(JSON.stringify({ ...file, schemaVersion: 8 })).ok).toBe(false);
});

import { markFoodDay } from "../lib/db/food-days.repo";
import { getDataGeneration } from "../lib/db";

it("keeps automatic days in JSON 9 and validates, rolls back and restores explicit flags in JSON 10", async () => {
  const old = parseBackup(JSON.stringify(legacyFoodJournal()));
  if (!old.ok) throw Error(old.errors.join());
  await restoreBackup(old.data);
  const base = await exportData();
  const legacy = structuredClone(base);
  delete legacy.data.foodDays;
  delete legacy.data.portionDrafts;
  delete legacy.data.foodBreaks;
  legacy.schemaVersion = 9;
  const parsed = parseBackup(serializeBackup(legacy));
  if (!parsed.ok) throw Error(parsed.errors.join());
  expect(parsed.data).toEqual(base.data);
  const date = "2026-12-27";
  const generation = await getDataGeneration();
  await markFoodDay(date, true, false, generation);
  await expect(markFoodDay(date, true, false, generation)).rejects.toThrow();
  const current = await exportData();
  const flag = { date, incomplete: true } as const;
  expect(current.data.foodDays).toEqual([flag]);
  for (const foodDays of [
    [flag, flag],
    [{ date: "2026-02-29", incomplete: true }],
    [{ date, incomplete: false }],
    [{ ...flag, unknown: 0 }],
    null,
  ]) {
    expect(parseBackup(JSON.stringify({ ...current, data: { ...current.data, foodDays } })).ok).toBe(false);
  }
  await expect(restoreBackup({ ...base.data, foodDays: [flag, flag] })).rejects.toThrow();
  expect((await exportData()).data).toEqual(current.data);
  const valid = parseBackup(serializeBackup(current));
  if (!valid.ok) throw Error(valid.errors.join());
  await restoreBackup(parsed.data);
  expect(await db.foodDays.count()).toBe(0);
  await restoreBackup(valid.data);
  expect((await exportData()).data).toEqual(current.data);
  await expect(markFoodDay(date, false, true, generation)).rejects.toThrow();
});

it.each([8, 9, 10])("preserves every table when upgrading version %i", async (version) => {
  const old = new Dexie("fit-day-migration");
  old
    .version(8)
    .stores({
      weightEntries: "id, &date",
      exercises: "id",
      sets: "id, exerciseId, trainingId, date, [exerciseId+date]",
      trainings: "id, date",
      settings: "key",
      meta: "key",
      drafts: "key",
      foods: "id",
      foodLog: "id, date, createdAt, batch, ref, templateId",
      foodVersions: "[id+revision], id",
      corrections: "id, source",
    });
  if (version === 10) old.version(10).stores({ portionDrafts: "id" });
  if (version >= 9) old.version(9).stores({ foodDays: "date" });
  const current = new FitDatabase(old.name);
  try {
    if (version >= 9) await old.table("foodDays").add({ date: "2026-12-27", incomplete: true });
    const data = legacyFoodJournal().data;
    for (const [name, rows] of Object.entries({ ...data, foodVersions: data.foods }))
      await old.table(name).bulkAdd(rows);
    const original = await Promise.all(
      old.tables.map(async (t) => ({ name: t.name, rows: await t.toArray() })),
    );
    old.close();

    const interrupted = new FitDatabase(old.name);
    interrupted.version(11).upgrade(async (transaction) => {
      await transaction.table("foodLog").clear();
      throw Error("Interrupted upgrade");
    });
    await expect(interrupted.open()).rejects.toThrow("Interrupted upgrade");
    interrupted.close();
    await old.open();
    expect(old.verno).toBe(version);
    for (const { name, rows } of original) expect(await old.table(name).toArray()).toEqual(rows);
    old.close();

    await current.open();
    for (const { name, rows } of original) expect(await current.table(name).toArray()).toEqual(rows);
    expect(await current.portionDrafts.count()).toBe(0);
    expect(await current.foodBreaks.count()).toBe(0);
  } finally {
    old.close();
    await current.delete();
  }
});

it("restores v10 and retains unfinished fields, times and preferences through v11", async () => {
  const legacy = parseBackup(JSON.stringify(legacyFoodJournal()));
  if (!legacy.ok) throw Error(legacy.errors.join());
  await restoreBackup(legacy.data);
  const old = await exportData();
  delete old.data.portionDrafts;
  delete old.data.foodBreaks;
  old.schemaVersion = 10;
  expect(parseBackup(serializeBackup(old)).ok).toBe(true);
  const original = old.data.foodLog![0];
  const draft = {
    id: original.id, revision: 1, original, date: original.date, section: "Custom",
    custom: original.section, route: "/food", scroll: 12, focus: "Portion", sourceFactor: 250,
    value: { text: "", resolved: null, factor: 250, unit: "g", basis: "g" } as const,
  };
  await db.portionDrafts.add(draft);
  await db.settings.put({ key: "weightRange", value: "All" });
  await db.drafts.update("active", { startTime: "18:10" });
  const file = await exportData();
  const result = parseBackup(serializeBackup(file));
  if (!result.ok) throw Error(result.errors.join());
  expect(result.data.drafts?.[0].startTime).toBe("18:10");
  await restoreBackup(result.data);
  await expect(restoreBackup({ ...result.data, portionDrafts: [draft, draft] })).rejects.toThrow();
  expect((await exportData()).data).toEqual(file.data);
  const saved = file.data.portionDrafts![0];
  saved.value = { ...saved.value, unit: "pc", factor: 55, text: "1.82", resolved: 100 };
  expect(parseBackup(serializeBackup(file)).ok).toBe(true);
  saved.value.text = "2";
  expect(parseBackup(serializeBackup(file)).ok).toBe(false);
  saved.value.text = "1.82";
  saved.original.sourceVersion = 999;
  expect(parseBackup(serializeBackup(file)).ok).toBe(false);
  delete saved.original.sourceVersion;
  saved.id = "foreign";
  expect(parseBackup(serializeBackup(file)).ok).toBe(false);
  file.data.portionDrafts = [];
  file.data.drafts![0].startTime = "24:00";
  expect(parseBackup(serializeBackup(file)).ok).toBe(false);
  await restoreBackup(legacy.data);
  expect(await db.portionDrafts.count()).toBe(0);
});

import { finishPortionDraft, storePortionDraft } from "../lib/db/portion-drafts.repo";
import { portionValue } from "../lib/nutrition/portion-value";

it("rejects stale draft writes, concurrent entry updates and pre-restore operations", async () => {
  const legacy = parseBackup(JSON.stringify(legacyFoodJournal()));
  if (!legacy.ok) throw Error(legacy.errors.join());
  await restoreBackup(legacy.data);
  const original = legacy.data.foodLog![0];
  const generation = await getDataGeneration();
  const draft = {
    original, id:original.id, revision:1, date:original.date, section:original.section,
    custom:"", route:"/food", focus:"Portion", scroll:0, sourceFactor:250, value:portionValue(original),
  };
  await storePortionDraft(draft, undefined, generation);
  await expect(storePortionDraft(draft, undefined, generation)).rejects.toThrow(/another window/);
  await db.foodLog.update(original.id, {revision:2});
  await expect(finishPortionDraft(original,draft,generation,original)).rejects.toThrow(/changed/);
  expect(await db.portionDrafts.get(original.id)).toEqual(draft);
  await restoreBackup(legacy.data);
  await expect(storePortionDraft(draft, undefined, generation)).rejects.toThrow(/replaced/);
});

import { commitCorrection, readFoodState } from "../lib/db/corrections.repo";
import { previewCorrection } from "../lib/nutrition/corrections";

it("round-trips the pre-break journal with linked corrections, settings and both drafts", async () => {
  const fixture = legacyFoodJournal();
  const parsed = parseBackup(JSON.stringify(fixture));
  if (!parsed.ok) throw Error(parsed.errors.join());
  await restoreBackup(parsed.data);
  const generation = await getDataGeneration();
  await db.settings.put({ key: "exerciseRange", value: "1M" });
  await db.foods.update("p", { pinned: true });
  const state = await readFoodState();
  const source = state.foods.find((food) => food.id === "p")!;
  const impact = previewCorrection(state, "p", { ...source.nutrients, kcal: 180 });
  await commitCorrection(impact, generation, "applied");
  const original = (await db.foodLog.get("l1"))!;
  await markFoodDay(original.date, true, false, generation);
  await storePortionDraft({
    id: original.id, original, revision: 1, date: original.date, section: original.section,
    custom: original.section, route: "#/food", focus: "Portion", scroll: 38,
    sourceFactor: 250, value: portionValue(original, source),
  }, undefined, generation);

  const expected = await exportData();
  const backup = parseBackup(serializeBackup(expected));
  if (!backup.ok) throw Error(backup.errors.join());
  await resetDatabase();
  await restoreBackup(backup.data);
  const actual = await exportData();
  expect(actual.data).toEqual(expected.data);
  expect(actual.data.sets).toHaveLength(775);
  expect(actual.data.foodDays).toEqual([{ date: original.date, incomplete: true }]);
  expect(actual.data.corrections?.[0].id).toBe("applied");
});
