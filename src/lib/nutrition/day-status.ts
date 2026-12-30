import type { TFoodEntry, TNutrients } from "./food.types";
import { sumPortions } from "./nutrients";

export type TDayFilter = { today: string; incomplete: Set<string>; all: boolean };

export function dayStatus(date: string, today: string, marked: boolean) {
  return date === today ? "In progress" : marked ? "Incomplete" : "Included";
}

export function knownAmount(rows: TFoodEntry[], key: keyof TNutrients) {
  return sumPortions(rows.filter((row) => row.snapshot[key] !== null))[key];
}
