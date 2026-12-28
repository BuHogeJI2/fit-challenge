import type { TBackupFile } from "../lib/backup";
import { addDays } from "../lib/dates";
import type { TMetric } from "../lib/db";

const metrics: TMetric[] = ["reps_weight", "reps", "time", "session"];
const stamp = (date: string) => ({ createdAt: date + "T08:00:00.000Z", updatedAt: date + "T09:00:00.000Z" });

export function syntheticJournal(): TBackupFile {
  const end = "2026-12-27";
  const weightEntries = Array.from({ length: 91 }, (_, i) => {
    const date = addDays(end, -Math.floor((i * 117) / 90));
    return {
      id: "w" + i,
      date,
      weightKg: (854 + Math.round(7 * Math.sin(i / 4)) + Math.floor(i / 8)) / 10,
      note: i === 3 ? "Morning" : null,
      ...stamp(date),
    };
  });
  const exercises = Array.from({ length: 26 }, (_, i) => ({
    id: "x" + i,
    name: ["Bench press", "Pull-ups", "Plank", "Boxing"][i] ?? "Exercise " + i,
    metric: metrics[i % 4],
    metricLockedAt: stamp(end).createdAt,
    progressView: "total" as const,
    progressWeightKg: i === 0 ? 70 : null,
    archivedAt: i === 25 ? stamp(end).updatedAt : null,
    ...stamp(end),
  }));
  const trainings = Array.from({ length: 65 }, (_, i) => {
    const date = addDays(end, -Math.floor(i / 2) * 3);
    return { id: "t" + i, name: "Training " + i, date, note: null, ...stamp(date) };
  });
  const sets = Array.from({ length: 775 }, (_, i) => {
    const parent = trainings[i % trainings.length];
    const exercise = exercises[i % 25];
    return {
      id: "s" + i,
      exerciseId: exercise.id,
      trainingId: parent.id,
      date: parent.date,
      reps: exercise.metric.startsWith("reps") ? 8 : null,
      seconds: exercise.metric === "time" ? 65 : null,
      weightKg: exercise.metric === "reps_weight" ? (i === 25 || i === 50 ? 74 : i === 0 ? 70 : 62.55) : null,
      note: i === 0 ? "Controlled" : null,
      ...stamp(parent.date),
    };
  });
  return {
    app: "fit",
    schemaVersion: 4,
    exportedAt: stamp(end).updatedAt,
    data: { weightEntries, exercises, trainings, sets, settings: [{ key: "goalWeightKg", value: 80 }] },
  };
}
