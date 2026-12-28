import { addDays, differenceInDays, getMonthKey, getMonthRange, getWeekStart, shiftMonth } from "../dates";
import type { TSet, TExercise, TWeightEntry } from "../db";
import type { TFoodEntry } from "../nutrition/food.types";
import { sumPortions, macroEnergy } from "../nutrition/nutrients";

export function calendarBounds(anchor: string, today: string, unit: "week" | "month", offset = 0) {
  const start = addDays(getWeekStart(anchor), offset * 7);
  const window =
    unit === "week"
      ? { start, end: addDays(start, 6) }
      : getMonthRange(shiftMonth(getMonthKey(anchor), offset));
  const pending = window.end > today;
  const end = pending ? today : window.end;
  return { start: window.start, end, pending, length: differenceInDays(end, window.start) + 1 };
}

export function nutritionPeriod(rows: TFoodEntry[], goal: number | null, start: string, end: string) {
  const recorded = rows.filter((row) => row.date >= start && row.date <= end);
  const buckets = new Map<string, TFoodEntry[]>();
  for (const row of recorded) {
    const group = buckets.get(row.date) ?? [];
    group.push(row);
    buckets.set(row.date, group);
  }
  const days = [...buckets]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, items]) => ({ date, ...sumPortions(items) }));
  const points = days.flatMap((day) =>
    day.protein === null ? [] : [{ date: day.date, value: day.protein }],
  );
  const kcal = days.flatMap((day) => (day.kcal === null ? [] : [day.kcal]));
  const mean = (data: number[]) => (data.length ? data.reduce((a, b) => a + b, 0) / data.length : null);
  const totals = sumPortions(recorded);
  return {
    totals,
    shares: macroEnergy(totals),
    points,
    days,
    energyDays: kcal.length,
    coverage: differenceInDays(end, start) + 1,
    meanKcal: mean(kcal),
    meanProtein: mean(points.map((point) => point.value)),
    reached: goal === null ? null : points.filter((point) => point.value >= goal).length,
  };
}

export function periodOverview(
  weights: TWeightEntry[],
  logs: TFoodEntry[],
  sets: TSet[],
  start: string,
  end: string,
  goal: number | null,
) {
  const inRange = (row: { date: string }) => row.date >= start && row.date <= end;
  const measured = weights.filter(inRange);
  const sessions = sets.filter(inRange);
  const meanKg = measured.length
    ? measured.reduce((sum, row) => sum + Math.round(row.weightKg * 10), 0) / 10 / measured.length
    : null;
  return {
    meanKg,
    measured: measured.length,
    food: nutritionPeriod(logs, goal, start, end),
    sessions: new Set(sessions.map((s) => s.trainingId)).size,
    active: new Set(sessions.map((s) => s.date)).size,
  };
}

export const compareKnown = (current: number | null, previous: number | null) =>
  current === null || previous === null ? null : current - previous;

export function breakdown(
  sets: TSet[],
  exercises: TExercise[],
  start: string,
  end: string,
  byGroup: boolean,
) {
  const items = new Map(exercises.map((row) => [row.id, row]));
  const groups = new Map<string, { name: string; unit: string; value: number; count: number }>();
  for (const row of sets) {
    if (row.date < start || row.date > end) continue;
    const exercise = items.get(row.exerciseId);
    if (!exercise) continue;
    const name = byGroup ? exercise.group || "Unclassified" : exercise.name;
    const unit = { reps: "reps", reps_weight: "kg × reps", time: "s", session: "visits" }[exercise.metric];
    const id = JSON.stringify([byGroup ? name : exercise.id, unit]);
    const entry = groups.get(id) ?? { name, unit, value: 0, count: 0 };
    entry.count++;
    if (exercise.metric === "reps_weight") entry.value += Math.round(row.weightKg! * 100) * row.reps!;
    else entry.value += row.reps ?? row.seconds ?? 1;
    groups.set(id, entry);
  }
  return [...groups.values()]
    .map((entry) => ({ ...entry, value: entry.unit === "kg × reps" ? entry.value / 100 : entry.value }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.unit.localeCompare(b.unit));
}
