import type { TFood, TFoodEntry } from "../../lib/nutrition/food.types";
export interface IPickerProps {
  checked: string;
  today: string;
  date: string;
  foods: TFood[];
  logs: TFoodEntry[];
  query: string;
  busy: boolean;
  meal: string;
  search: (query: string) => void;
  select: (food: TFood, quick: boolean) => void;
  choose: (meal: string) => void;
  create: () => void;
  browse: () => void;
}
