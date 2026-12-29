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

it("uses the highest reps to break load ties and keeps each exercise's own unit", () => {
  const all = syntheticJournal().data.sets;
  const records = (metric: Parameters<typeof exerciseRecords>[0], id: string) =>
    exerciseRecords(metric, all.filter(row=>row.exerciseId===id), "2026-12-27", "2026-12-27");
  expect(records("reps_weight","x0")).toMatchObject({best:{weightKg:74,reps:8},latest:{weightKg:70,reps:8}});
  expect(records("reps","x1")).toMatchObject({unit:"reps",best:{reps:8}});
  expect(records("time","x2")).toMatchObject({unit:"s",best:{seconds:65}});
  const base=all[0];
  const tie=exerciseRecords("reps_weight",[base,{...base,reps:9}],base.date,base.date);
  expect(tie.latest?.reps).toBe(9);
  expect(exerciseRecords("session",[base,{...base,durationSeconds:120}],base.date,base.date))
    .toMatchObject({count:2,known:1,seconds:120,days:1});
});
