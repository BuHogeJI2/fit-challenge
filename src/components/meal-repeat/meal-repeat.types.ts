import type { TFoodEntry } from "../../lib/nutrition/food.types";
export interface IRepeatProps {
  source: TFoodEntry[];
  date: string;
  generation: number;
  close: () => void;
}
