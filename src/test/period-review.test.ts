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
