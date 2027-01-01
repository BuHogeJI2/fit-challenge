import { addDays, differenceInDays, getMonthKey, getMonthRange, getWeekStart, shiftMonth } from "../dates";
import type { TSet, TExercise, TWeightEntry } from "../db";
import type { TFoodEntry } from "../nutrition/food.types";
import {
  resolveDay,
  countsForAverage,
  trackingCoverage,
  knownAmount,
  type TDayFilter,
} from "../nutrition/day-status";
import { sumPortions, macroEnergy } from "../nutrition/nutrients";

type TInterval = "week" | "month" | "4w";

function calendarWindow(anchor: string, unit: TInterval, offset: number) {
  if (unit === "month") return getMonthRange(shiftMonth(getMonthKey(anchor), offset));
  if (unit === "4w") {
    const end = addDays(anchor, offset * 28);
    return { start: addDays(end, -27), end };
  }
  const start = addDays(getWeekStart(anchor), offset * 7);
  return { start, end: addDays(start, 6) };
}

export function calendarBounds(anchor: string, today: string, unit: TInterval, offset = 0) {
  const current = calendarWindow(anchor, unit, 0);
  const target = calendarWindow(anchor, unit, offset);
  const pending = current.end > today;
  if (!pending) return { ...target, pending, length: differenceInDays(target.end, target.start) + 1 };
  const prior = calendarWindow(anchor, unit, -1);
  const elapsed = Math.min(
    differenceInDays(today, current.start),
    differenceInDays(prior.end, prior.start),
    differenceInDays(target.end, target.start),
  );
  return { start: target.start, end: addDays(target.start, elapsed), pending, length: elapsed + 1 };
}

export function nutritionPeriod(
  rows: TFoodEntry[],
  goal: number | null,
  start: string,
  end: string,
  filter?: TDayFilter,
) {
  const recorded = rows.filter(
    (row) => row.date >= start && row.date <= end && (!filter || row.date <= filter.today),
  );
  const buckets = new Map<string, TFoodEntry[]>();
  for (const row of recorded) {
    const group = buckets.get(row.date) ?? [];
    group.push(row);
    buckets.set(row.date, group);
  }
  const days = [...buckets]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, items]) => {
      const status = filter ? resolveDay(date, filter.today, true, filter) : ("Included" as const);
      return {
        date,
        ...sumPortions(items),
        status,
        eligible: !filter || countsForAverage(status, filter.all),
        knownKcal: knownAmount(items, "kcal"),
        knownProtein: knownAmount(items, "protein"),
      };
    });
  const eligible = days.filter((d) => d.eligible);
  const series = (key: "protein" | "kcal") =>
    days.flatMap((day) => {
      const value = key === "protein" ? day.knownProtein : day.knownKcal;
      return value === null
        ? []
        : [
            {
              date: day.date,
              value,
              paused: day.status === "Not tracking",
              striped: day.status === "Incomplete" || day.status === "In progress",
              partial: day[key] === null,
            },
          ];
    });
  const points = series("protein");
  const energy = series("kcal");
  const protein = eligible.flatMap((d) => d.protein ?? []);
  const kcal = eligible.flatMap((d) => d.kcal ?? []);
  const mean = (data: number[]) => (data.length ? data.reduce((a, b) => a + b, 0) / data.length : null);
  const totals = sumPortions(recorded);
  const statuses = new Map(days.map((day) => [day.date, day.status]));
  const contributions = [...new Set(statuses.values())].map((status) => ({
    status,
    kcal: knownAmount(
      recorded.filter((row) => statuses.get(row.date) === status),
      "kcal",
    ),
  }));
  return {
    totals,
    contributions,
    recordedKcal: knownAmount(recorded, "kcal"),
    recordedProtein: knownAmount(recorded, "protein"),
    shares: macroEnergy(totals),
    points,
    days,
    energy,
    energyDays: kcal.length,
    proteinDays: protein.length,
    carbDays: eligible.filter((day) => day.carbs !== null).length,
    fatDays: eligible.filter((day) => day.fat !== null).length,
    tracking: filter ? trackingCoverage(start, end, filter, new Set(buckets.keys())) : null,
    coverage: differenceInDays(end, start) + 1,
    meanKcal: mean(kcal),
    meanProtein: mean(protein),
    reached: goal === null ? null : protein.filter((value) => value >= goal).length,
  };
}

export function periodOverview(
  weights: TWeightEntry[],
  logs: TFoodEntry[],
  sets: TSet[],
  start: string,
  end: string,
  goal: number | null,
  filter?: TDayFilter,
) {
  const inRange = (row: { date: string }) => row.date >= start && row.date <= end;
  const measured = weights.filter(inRange);
  const sessions = sets.filter(inRange);
  const markers = new Map<string, Set<string>>();
  for (const set of sessions) {
    const ids = markers.get(set.date) ?? new Set<string>();
    ids.add(set.trainingId);
    markers.set(set.date, ids);
  }
  const meanKg = measured.length
    ? measured.reduce((sum, row) => sum + Math.round(row.weightKg * 10), 0) / 10 / measured.length
    : null;
  return {
    weight: measured
      .map((row) => ({ date: row.date, value: row.weightKg }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    training: [...markers].map(([date, ids]) => ({ date, value: ids.size })),
    meanKg,
    measured: measured.length,
    food: nutritionPeriod(logs, goal, start, end, filter),
    sessions: new Set(sessions.map((s) => s.trainingId)).size,
    active: markers.size,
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
