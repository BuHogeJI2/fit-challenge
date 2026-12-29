import type { TFood, TFoodEntry } from "../../lib/nutrition/food.types";
export interface IPickerProps {
  foods: TFood[];
  logs: TFoodEntry[];
  query: string;
  busy: boolean;
  meal: string;
  search: (query: string) => void;
  select: (food: TFood, quick: boolean) => void;
  choose: (meal: string) => void;
  browse: () => void;
}
