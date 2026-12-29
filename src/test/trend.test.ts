import { expect, it } from "vitest";
import { deleteWeightEntry, saveWeightEntry, listWeightEntries, getDataGeneration } from "../lib/db";
import {syntheticJournal} from "./redesign-fixture";
import { weightTrend, startOfPeriod } from "../lib/stats/trend";
import { resetDatabase } from "./db-test-utils";

it("includes the six days preceding visible measurements, even across a leap date", async () => {
  await resetDatabase();
  expect(startOfPeriod("1M", "2024-03-01", "")).toBe("2024-02-01");
  for (const [date, weightKg] of [
    ["2026-03-03", 80],
    ["2026-03-04", 82],
    ["2026-03-10", 86],
    ["2026-03-11", 85],
  ] as const) {
    await saveWeightEntry({ date, weightKg });
  }
  const result = weightTrend(await listWeightEntries(), "1W", "2026-03-10");
  expect(result).toMatchObject({ count: 2, mean: 84, change: 4, latest: { weightKg: 85 } });
  expect(result.points.map((p) => p.mean)).toEqual([81, 84]);
});

it("refuses a stale weight replacement and a newly occupied date", async () => {
  await resetDatabase();
  const generation = await getDataGeneration();
  const source = await saveWeightEntry({ date: "2026-03-03", weightKg: 80 });
  const input = { date: "2026-03-04", weightKg: 82 };
  const move = () => saveWeightEntry(input, source.id, { source, destination: null, generation });
  const target = await saveWeightEntry(input);
  await expect(move()).rejects.toThrow("Reload");
  await saveWeightEntry({ ...source, note: "Changed" });
  await expect(
    saveWeightEntry(input, source.id, { source, destination: target, generation }),
  ).rejects.toThrow("Reload");
  expect(await listWeightEntries()).toHaveLength(2);
});

it("moves a weigh-in to a free day and prevents a stale delete", async () => {
  await resetDatabase();
  const generation = await getDataGeneration();
  const source = await saveWeightEntry({ date: "2026-03-03", weightKg: 80, note: "AM" });
  const moved = await saveWeightEntry({ ...source, date: "2026-03-04" }, source.id, {
    source,
    destination: null,
    generation,
  });
  await expect(deleteWeightEntry(source.id, { record: source, generation })).rejects.toThrow("Reload");
  expect(await listWeightEntries()).toEqual([moved]);
  expect(moved).toMatchObject({ id: source.id, note: "AM", date: "2026-03-04" });
});

it("retains the independent latest weight for empty and complete ranges", () => {
  const rows = syntheticJournal().data.weightEntries.reverse();
  expect(weightTrend(rows, "All", "2026-12-27")).toMatchObject({ count: 91, latest: { weightKg: 85.4 } });
  expect(weightTrend(rows, "1W", "2026-08-01")).toMatchObject({ count: 0, latest: { weightKg: 85.4 }, mean: null });
});
