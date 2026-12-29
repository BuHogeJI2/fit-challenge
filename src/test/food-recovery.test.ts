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
        expect(await current.table(name).get("key" in row ? row.key : row.id)).toEqual(row);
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
