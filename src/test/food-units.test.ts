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
