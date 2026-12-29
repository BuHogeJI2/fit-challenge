import type { TFoodEntry } from "../../lib/nutrition/food.types";
export interface IMealTemplateProps {
  items: TFoodEntry[];
  generation: number;
  close: () => void;
}
