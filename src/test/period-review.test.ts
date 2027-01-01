import { expect, it } from "vitest";
import { emptyNutrients, dailyNutrition } from "../lib/nutrition/nutrients";
import { startPortion } from "../lib/nutrition/entry";
import {
  breakdown,
  compareKnown,
  calendarBounds,
  nutritionPeriod,
  periodOverview,
} from "../lib/stats/overview";
import { syntheticJournal } from "./redesign-fixture";

const end = "2026-12-27";
const start = "2026-12-21";
function food(protein: number | null, date = end) {
  return startPortion(
    [{ ref: "x", name: "Dish", grams: 100, snapshot: { kcal: 130, protein, carbs: 10, fat: 5 } }],
    date,
    "Dinner",
  )[0];
}

it("keeps label kcal independent of macro energy and goals optional", () => {
  expect(dailyNutrition([food(10)], null)).toMatchObject({
    shares: { energy: 125, protein: 32, carbs: 32, fat: 36 },
    values: { kcal: 130 },
    remaining: null,
  });
  expect(dailyNutrition([food(112)], 150).remaining).toBe(38);
  expect(dailyNutrition([food(160)], 150).remaining).toBe(0);
  expect(dailyNutrition([food(null)], 150).remaining).toBeNull();
  expect(dailyNutrition([], 150).values).toEqual(emptyNutrients());
  expect(
    dailyNutrition([{ ...food(0), snapshot: { kcal: 1, fat: 0, carbs: 0, protein: 0 } }], null).shares,
  ).toBeNull();
});

it("uses independent coverage for measured values, visits, days, and entries", () => {
  const rows = [food(100, start), food(140, end)];
  expect(nutritionPeriod(rows, 130, start, end)).toMatchObject({ coverage: 7, meanProtein: 120, reached: 1 });
  expect(nutritionPeriod([...rows, food(null, start)], 130, start, end)).toMatchObject({
    meanProtein: 140,
    reached: 1,
    energyDays: 2,
    shares: null,
  });
  const data = syntheticJournal().data;
  const sets = [data.sets[0], data.sets[1], data.sets[3]];
  expect(periodOverview([], rows, sets, start, end, 130)).toMatchObject({
    meanKg: null,
    measured: 0,
    active: 2,
    sessions: 3,
  });
  expect(compareKnown(null, 2)).toBeNull();
  expect(calendarBounds("2024-03-02", end, "month", -1)).toMatchObject({ length: 29, end: "2024-02-29" });
  expect(calendarBounds("2025-01-01", "2025-01-01", "week")).toMatchObject({
    start: "2024-12-30",
    length: 3,
    pending: true,
  });
  const combined = [{ ...sets[0], weightKg: 70, reps: 10 }, { ...sets[0], weightKg: 74, reps: 5 }, sets[1]];
  expect(breakdown(combined, data.exercises, start, end, true)).toHaveLength(2);
  expect(breakdown(combined, data.exercises, start, end, false)).toContainEqual(
    expect.objectContaining({ value: 1070, unit: "kg × reps" }),
  );
});

it("matches weekdays and counts sessions separately from training days", () => {
  const today = "2026-12-29";
  expect(calendarBounds(today, today, "week")).toMatchObject({ start: "2026-12-28", end: today, length: 2 });
  const prior = calendarBounds(today, today, "week", -1);
  expect(prior).toMatchObject({ start: "2026-12-21", end: "2026-12-22", length: 2 });
  const sessions = syntheticJournal()
    .data.sets.slice(0, 3)
    .map((row, i) => ({ ...row, date: i === 2 ? "2026-12-23" : "2026-12-22" }));
  expect(periodOverview([], [], sessions, prior.start, prior.end, null)).toMatchObject({
    active: 1,
    sessions: 2,
    training: [{ date: "2026-12-22", value: 2 }],
  });
});

it("clips both elapsed months to leap February and leaves completed months whole", () => {
  const today = "2024-03-30";
  expect(calendarBounds(today, today, "month").end).toBe("2024-03-29");
  expect(calendarBounds(today, today, "month", -1).end).toBe("2024-02-29");
  expect(calendarBounds(today, "2024-04-01", "month").length).toBe(31);
  expect(calendarBounds("2025-01-01", "2025-01-01", "week", -1).end).toBe("2024-12-25");
  expect(calendarBounds(end, end, "4w", -1)).toMatchObject({ length: 28, end: "2026-11-29" });
});

it("distinguishes known zero from missing amounts in six logged days", () => {
  const rows = [21, 22, 23, 24, 25, 27].map((d) => food(10, "2026-12-" + d));
  rows[0].snapshot = { kcal: 0, carbs: null, protein: 0, fat: 0 };
  rows[1].snapshot.protein = null;
  const result = nutritionPeriod(rows, null, start, end);
  expect(result).toMatchObject({
    energyDays: 6,
    carbDays: 5,
    fatDays: 6,
    coverage: 7,
    meanProtein: 8,
    shares: null,
  });
  expect(result.energy[0].value).toBe(0);
  expect(result.energy.some((row) => row.date === "2026-12-26")).toBe(false);
});

it("separates eligibility, known totals, and plotted observations", () => {
  const rows = [
    [24, 2100, 160],
    [25, 1800, 130],
    [27, 1950, 140],
    [28, 1700, 110],
    [29, 672, 60],
    [30, 374, 31.6],
  ].map(([day, kcal, protein]) => {
    const row = food(protein, "2026-12-" + day);
    row.snapshot.kcal = kcal;
    return row;
  });
  const filter = { today: "2026-12-30", incomplete: new Set(["2026-12-28"]), all: false };
  const run = (all: boolean) => nutritionPeriod(rows, 150, "2026-12-24", filter.today, { ...filter, all });
  const full = run(false),
    every = run(true);
  expect(full).toMatchObject({
    meanKcal: 1630.5,
    meanProtein: 122.5,
    energyDays: 4,
    proteinDays: 4,
    reached: 1,
  });
  expect(every).toMatchObject({ energyDays: 6, proteinDays: 6, reached: 1 });
  expect(every.meanKcal).toBeCloseTo(1432.66667);
  expect(every.meanProtein).toBeCloseTo(105.26667);
  expect(full.points).toEqual(every.points);
  expect(full.energy.filter((p) => p.striped)).toHaveLength(2);
  rows.push(food(null, "2026-12-24"));
  expect(run(false)).toMatchObject({ energyDays: 4, proteinDays: 3, reached: 0 });
  expect(run(false).points[0]).toMatchObject({ value: 160, partial: true });
  expect(nutritionPeriod([food(0)], null, start, end, filter)).toMatchObject({
    meanProtein: 0,
    reached: null,
  });
});

it("keeps the week and scales while changing the days in the averages", () => {
  const rows = [food(60, "2026-12-29"), food(31.6, "2026-12-30"), food(19.6, "2026-12-31")];
  rows.forEach((row, i) => { row.snapshot.kcal = [672, 374, 254][i]; });
  const result = (all: boolean) => nutritionPeriod(rows, null, "2026-12-25", "2026-12-31", {
    today: "2026-12-31", incomplete: new Set<string>(), all,
  });
  const full = result(false), logged = result(true);
  expect(full.meanKcal).toBe(523);
  expect(full.meanProtein).toBeCloseTo(45.8);
  expect(Math.round(logged.meanKcal!)).toBe(433);
  expect(logged.meanProtein!.toFixed(1)).toBe("37.1");
  expect(logged.energy).toEqual(full.energy);
  expect(logged.points).toEqual(full.points);
});

import { holidayMeals } from "./holiday-fixture";

it("preserves recorded amounts across the New Year boundary", () => {
  const report = nutritionPeriod(holidayMeals(), 150, "2026-12-26", "2027-01-01");
  expect(report.totals.kcal).toBe(5028);
  expect(report.totals.protein).toBeCloseTo(361.2);
  expect(report.days).toHaveLength(4);
});
