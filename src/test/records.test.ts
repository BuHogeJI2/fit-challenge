import { expect, it } from "vitest";
import { syntheticJournal } from "./redesign-fixture";
import { exerciseRecords } from "../lib/stats/records";

it("distinguishes all-load records from latest, exact load and volume", () => {
  const base = syntheticJournal().data.sets[0];
  const rows = [
    [70, 10],
    [74, 5],
    [70, 8],
  ].map(([weightKg, reps], i) => ({
    ...base,
    weightKg,
    reps,
    trainingId: String(i),
    date: i === 2 ? "2026-03-11" : "2026-03-10",
  }));
  const progress = exerciseRecords("reps_weight", rows, "2026-03-10", "2026-03-11");
  expect(progress.points.map((row) => row.value)).toEqual([74, 70]);
  expect(progress.points[0].ids).toEqual(["0", "1"]);
  expect(progress.latest?.weightKg).toBe(70);
  const volume = exerciseRecords("reps_weight", rows, "2026-03-10", "2026-03-11", false, true);
  expect(volume.best?.weightKg).toBe(74);
  expect(volume.points.map((point) => point.value)).toEqual([1070, 560]);
  expect(exerciseRecords("reps_weight", rows, "2026-03-11", "2026-03-11").best?.weightKg).toBe(74);
  expect(exerciseRecords("reps_weight", rows, "2026-03-10", "2026-03-10", false, true).total).toBe(1070);
  expect(exerciseRecords("session", [base, base], base.date, base.date)).toMatchObject({
    days: 1,
    count: 2,
    known: 0,
    points: [{ value: 2, ids: [base.trainingId] }],
  });
});
