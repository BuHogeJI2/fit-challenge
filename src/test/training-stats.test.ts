import { describe, expect, it } from "vitest";
import type { TExercise, TSet, TTraining } from "../lib/db";
import { getTrainingDayCounts, getTrainingExercises, getTrainingTitle, trainingDestination, trainingDestinations } from "../lib/stats";

const stamp = { createdAt: "2026-10-19T08:00:00.000Z", updatedAt: "2026-10-19T08:00:00.000Z" };
const training: TTraining = { id: "training", date: "2026-10-19", name: null, note: null, ...stamp };
const exercise = (id: string, name: string, metric: TExercise["metric"]): TExercise => ({
  id, name, metric, metricLockedAt: stamp.createdAt, progressWeightKg: null,
  progressView: "total", archivedAt: null, ...stamp,
});
const entry = (id: string, exerciseId: string, values: Partial<TSet> = {}): TSet => ({
  id, exerciseId, trainingId: training.id, date: training.date,
  reps: null, seconds: null, weightKg: null, note: null, ...stamp, ...values,
});

describe("training summaries", () => {
  it("derives a title from attached sessions only, unless a name was chosen", () => {
    const exercises = [exercise("boxing", "Boxing", "session"), exercise("reps", "Push-ups", "reps")];
    const sets = [entry("1", "boxing"), entry("2", "boxing"), entry("3", "reps", { reps: 20 })];
    expect(getTrainingTitle(training, sets, exercises)).toBe("Boxing");
    expect(getTrainingTitle({ ...training, name: "Morning" }, sets, exercises)).toBe("Morning");
    expect(getTrainingTitle({ ...training, id: "other" }, sets, exercises)).toBe("Training");
  });

  it("distinguishes same-day destinations without using the entry timestamp", () => {
    const exercises = [exercise("box", "Boxing", "session"), exercise("bp", "Bench press", "reps_weight")];
    const boxing = { ...training, id: "boxing" };
    const sets = [
      entry("a", "box", { trainingId: boxing.id, durationSeconds: 1800 }),
      ...["b", "c", "d"].map((id) => entry(id, "bp", { weightKg: 70, reps: 8 })),
    ];

    expect(trainingDestination(boxing, sets, exercises)).toEqual({ title: "Boxing", detail: "1 session · 30 min" });
    expect(trainingDestination(training, sets, exercises)).toEqual({ title: "Bench press", detail: "3 sets · 70 kg × 8" });
  });

  it("disambiguates identical sessions by date and stable ID even with a shared suffix", () => {
    const first = { ...training, id: "a1234" };
    const second = { ...training, id: "b1234" };
    const other = { ...training, date: "2026-10-18" };
    const labels = trainingDestinations([second, other, first], [], []);
    expect(labels.map((item) => item.title)).toEqual(["Training · #b1234", "Training", "Training · #a1234"]);
    expect(trainingDestinations([first, second], [], [])[0].action).toBe("Training · #a1234");
  });

  it("keeps session, time, reps and different loads separate", () => {
    const exercises = [exercise("boxing", "Boxing", "session"), exercise("hold", "Plank", "time"), exercise("load", "Squat", "reps_weight")];
    const groups = getTrainingExercises([
      entry("1", "boxing"), entry("2", "boxing"),
      entry("3", "hold", { seconds: 45 }), entry("4", "hold", { seconds: 60 }),
      entry("5", "load", { reps: 10, weightKg: 20 }), entry("6", "load", { reps: 8, weightKg: 24 }),
      entry("7", "load", { reps: 10, weightKg: 20 }),
    ], exercises);
    expect(groups.map((group) => [group.exercise?.name, group.summary])).toEqual([
      ["Boxing", "2 sessions"], ["Plank", "2 sets · 1:45"], ["Squat", "20 kg · 20 reps · 24 kg · 8 reps"],
    ]);
  });

  it("keeps an entry whose exercise is missing visible", () => {
    const missing = entry("orphan", "missing", { reps: 12, note: "Kept" });
    expect(getTrainingExercises([missing], [])).toEqual([
      { exerciseId: "missing", exercise: null, sets: [missing], summary: "1 entry" },
    ]);
  });
});

describe("training day counts", () => {
  it("counts each training with entries once and skips empty ones", () => {
    const boxing: TTraining = { ...training, id: "boxing", date: "2026-10-14" };
    const evening: TTraining = { ...training, id: "evening", date: "2026-10-14" };
    const leftover: TTraining = { ...training, id: "leftover", date: "2026-10-16", name: "Stretching" };
    const sets = [
      entry("a", "boxing-session", { trainingId: boxing.id, date: boxing.date }),
      entry("b", "push-ups", { trainingId: boxing.id, date: boxing.date, reps: 20 }),
      entry("c", "push-ups", { trainingId: evening.id, date: evening.date, reps: 15 }),
      entry("d", "push-ups", { reps: 10 }),
    ];

    expect(getTrainingDayCounts([boxing, evening, leftover, training], sets, "2026-10-12")).toEqual([
      { date: "2026-10-12", count: 0 },
      { date: "2026-10-13", count: 0 },
      { date: "2026-10-14", count: 2 },
      { date: "2026-10-15", count: 0 },
      { date: "2026-10-16", count: 0 },
      { date: "2026-10-17", count: 0 },
      { date: "2026-10-18", count: 0 },
    ]);
    expect(getTrainingDayCounts([training], sets, "2026-10-19")[0]).toEqual({ date: "2026-10-19", count: 1 });
  });
});
