import type { TFood, TFoodEntry } from "../../lib/nutrition/food.types";

export interface IFoodSummaryProps {
  date: string;
  log: () => void;
  compact?: boolean;
}

export interface IFoodLogProps {
  today: string;
  date: string;
  section?: string;
  initial?: TFoodEntry[] | null;
  library?: boolean;
  close: () => void;
}

export interface IFoodEditorProps {
  food: TFood;
  items: TFood[];
  save: (item: TFood) => Promise<void>;
  cancel: () => void;
  busy: boolean;
}

export interface IPortionsProps {
  rows: TFoodEntry[];
  foods: TFood[];
  today: string;
  save: (items: TFoodEntry[]) => Promise<void>;
  cancel: () => void;
  busy: boolean;
}
