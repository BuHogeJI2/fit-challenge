import { it, expect } from "vitest";
import { cookedNutrition, measure, measuredNutrition, parseAmount } from "../lib/nutrition/units";

const egg = { kcal: 140, protein: 12, carbs: null, fat: 0 };
it("scales portions without inventing conversions or nutrients", () => {
  const two = measure(2, "pc", "g", 55);
  expect(measuredNutrition(egg, two)).toEqual({ kcal: 154, protein: 13.2, carbs: null, fat: 0 });
  expect(measuredNutrition({ ...egg, kcal: 50 }, measure(200, "ml", "ml")).kcal).toBe(100);
  expect(measuredNutrition({ ...egg, kcal: 168 }, measure(250, "g", "g")).kcal).toBe(420);
  expect(measure(parseAmount("0,5"), "pc", "ml", 125).resolved).toBe(62.5);
  expect(parseAmount("0.5")).toBe(0.5);
  expect(() => measure(1, "ml", "g")).toThrow();
  expect(() => measure(1, "pc", "g")).toThrow();
  for (const x of [0, -1, Infinity, NaN]) expect(() => measure(1, "pc", "ml", x)).toThrow();
  expect(() => measure(Number.MAX_SAFE_INTEGER, "pc", "g", 2)).toThrow();
});
it("scales a cooked batch by measured yield", () => {
  const parts = [
    [250, 160],
    [200, 130],
    [10, 900],
  ].map(([amount, kcal]) => ({ nutrients: { ...egg, kcal }, portion: measure(amount, "g", "g") }));
  const meal = cookedNutrition(parts, 500);
  expect(meal.kcal).toBe(150);
  expect(measuredNutrition(meal, measure(300, "g", "g")).kcal).toBe(450);
  expect(() => cookedNutrition(parts, 0)).toThrow();
});

import { setResolved, stepPortion, quickAmounts, typePortion } from "../lib/nutrition/portion-value";

it("steps from exact values and never selects a rounded equivalent", () => {
  const value = setResolved({ text: "", resolved: null, factor: 55, basis: "g", unit: "pc" }, 100);
  expect(value.text).toBe("1.82");
  expect(quickAmounts(value, 110)).toEqual([27.5, 55, 110, 165]);
  expect(stepPortion(stepPortion(value, 1)!, -1)).toEqual(value);
  expect(stepPortion(typePortion(value, "0,5"), -1)).toBeNull();
  expect(typePortion(value, "1,82").resolved).toBeCloseTo(100.1);
  expect(typePortion(value, "0,").resolved).toBeNull();
  const milk = setResolved({ ...value, unit: "ml", basis: "ml", factor: null }, 200);
  expect(stepPortion(milk, 1)?.resolved).toBe(210);
  expect(quickAmounts(milk, 200)).toEqual([100, 200, 250, 500]);
});
