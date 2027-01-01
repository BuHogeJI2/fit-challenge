import { beforeEach, expect, it, vi } from "vitest";
import { db } from "../lib/db";
import { readSchedule, saveSchedule } from "../lib/db/food-days.repo";
import { exportData, parseBackup, serializeBackup, restoreBackup, wipeAllData } from "../lib/backup";
import { resetDatabase } from "./db-test-utils";
import { dayMode } from "../lib/nutrition/day-status";

beforeEach(resetDatabase);
const date = "2027-01-01";
const range = { kind: "range", start: "2026-12-31", end: "2027-01-02" } as const;

it("restores manual flags, exceptions and breaks and rejects malformed schedules", async () => {
  await saveSchedule(await readSchedule(), { kind: "day", date, mode: "Incomplete" });
  await saveSchedule(await readSchedule(), range);
  await saveSchedule(await readSchedule(), { kind: "day", date: range.start, mode: "Automatic" });
  const before = await readSchedule();
  const file = await exportData();
  const [row] = before.breaks;
  for (const foodBreaks of [
    null,
    [row, row],
    [row, { ...row, id: "other" }],
    [{ ...row, end: "2026-01-01" }],
    [{ ...row, exceptions: [date, date] }],
    [{ ...row, exceptions: ["2027-01-03"] }],
    [{ ...row, revision: 0 }],
  ]) {
    expect(parseBackup(JSON.stringify({ ...file, data: { ...file.data, foodBreaks } })).ok).toBe(false);
  }
  const parsed = parseBackup(serializeBackup(file));
  if (!parsed.ok) throw Error(parsed.errors.join());
  await wipeAllData();
  expect(await db.foodBreaks.count()).toBe(0);
  await restoreBackup(parsed.data);
  expect((await exportData()).data).toEqual(file.data);
  await expect(saveSchedule(before, range, true)).rejects.toThrow(/changed/);
  const old = structuredClone(file);
  delete old.data.foodBreaks;
  old.schemaVersion = 11;
  const legacy = parseBackup(serializeBackup(old));
  if (!legacy.ok) throw Error(legacy.errors.join());
  await restoreBackup(legacy.data);
  expect(dayMode(date, await readSchedule())).toBe("Incomplete");
});

it("rolls back a late failure and refuses a stale change", async () => {
  const initial = await readSchedule();
  await saveSchedule(initial, range);
  await expect(saveSchedule(initial, range, true)).rejects.toThrow(/changed/);
  const snapshot = await readSchedule();
  const edit = { kind: "day", date, mode: "Incomplete" } as const;
  const fail = vi.spyOn(db.foodBreaks, "bulkPut").mockRejectedValueOnce(Error("Disk full"));
  await expect(saveSchedule(snapshot, edit)).rejects.toThrow(/Disk full/);
  fail.mockRestore();
  expect(await readSchedule()).toEqual(snapshot);
  await saveSchedule(snapshot, edit);
  expect(dayMode(date, await readSchedule())).toBe("Incomplete");
});

it("merges only the confirmed overlaps and resumes the restored break independently", async () => {
  await saveSchedule(await readSchedule(), range);
  const next = { ...range, start: "2027-01-04", end: "2027-01-05" };
  await saveSchedule(await readSchedule(), next);
  const before = await readSchedule();
  const extended = { ...range, start: date, end: "2027-01-03" };
  await expect(saveSchedule(before, extended)).rejects.toThrow(/Confirm/);
  expect(await readSchedule()).toEqual(before);
  await saveSchedule(before, extended, true);
  const data = await exportData();
  await restoreBackup(data.data);
  const current = await readSchedule();
  const id = current.breaks.find((row) => row.start === range.start)!.id;
  await saveSchedule(current, { kind: "resume", date, id });
  const result = await readSchedule();
  expect(dayMode(range.start, result)).toBe("Not tracking");
  expect(dayMode(date, result)).toBe("Automatic");
  expect(dayMode(extended.end, result)).toBe("Automatic");
  expect(dayMode(next.start, result)).toBe("Not tracking");
});
