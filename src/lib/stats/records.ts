import { getMonthKey, getWeekStart } from "../dates";
import type { TMetric, TSet } from "../db";

const units = { reps: "reps", reps_weight: "kg", time: "s", session: "visits" };
const labels = {
  reps: "Most reps",
  reps_weight: "Heaviest set",
  time: "Longest hold",
  session: "Attendance",
};

export function exerciseRecords(
  metric: TMetric,
  rows: TSet[],
  start: string,
  end: string,
  monthly = false,
  volume = false,
) {
  const attendance = metric === "session";
  const value = (row: TSet) => {
    if (metric === "reps_weight")
      return volume ? (Math.round(row.weightKg! * 100) * row.reps!) / 100 : row.weightKg!;
    if (metric === "reps") return row.reps!;
    if (metric === "time") return row.seconds!;
    return 1;
  };
  const strength = (row: TSet) => (metric === "reps_weight" ? row.weightKg! : value(row));
  const ranked = [...rows].sort(
    (a, b) =>
      strength(b) - strength(a) ||
      (b.reps ?? 0) - (a.reps ?? 0) ||
      b.date.localeCompare(a.date) ||
      b.id.localeCompare(a.id),
  );
  const eligible = rows.filter((r) => r.date >= start && r.date <= end);
  const buckets = new Map<string, TSet[]>();
  for (const row of eligible) {
    const key = !attendance ? row.date : monthly ? getMonthKey(row.date) + "-01" : getWeekStart(row.date);
    const date = key < start ? start : key;
    const bucket = buckets.get(date) ?? [];
    bucket.push(row);
    buckets.set(date, bucket);
  }
  const points = [...buckets]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, items]) => ({
      date,
      value: attendance
        ? items.length
        : volume
          ? items.reduce((sum, row) => sum + Math.round(value(row) * 100), 0) / 100
          : Math.max(...items.map(value)),
      ids: [...new Set(items.map((item) => item.trainingId))],
    }));
  const days = new Set(eligible.map((row) => row.date));
  const latestDate = rows.reduce((date, row) => (row.date > date ? row.date : date), "");
  const recorded = eligible.filter((row) => row.durationSeconds != null);
  return {
    points,
    latest: ranked.find((r) => r.date === latestDate),
    best: ranked[0],
    unit: volume ? "kg × reps" : units[metric],
    label: volume ? "Volume" : labels[metric],
    count: eligible.length,
    days: days.size,
    total: eligible.reduce((sum, row) => sum + Math.round(value(row) * 100), 0) / 100,
    known: recorded.length,
    seconds: recorded.reduce((sum, row) => sum + row.durationSeconds!, 0),
  };
}
