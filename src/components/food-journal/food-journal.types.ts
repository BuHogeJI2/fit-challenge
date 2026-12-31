import type { TPortionValue, TFood, TFoodEntry, TIngredient } from "../../lib/nutrition/food.types";

export interface IFoodSummaryProps {
  date: string;
  log: () => void;
  compact?: boolean;
}

export interface IFoodLogProps {
  today: string;
  date: string;
  section?: string;
  remove?: (row: TFoodEntry) => Promise<void>;
  initial?: TFoodEntry[] | null;
  library?: boolean;
  source?: string;
  close: () => void;
}

export interface IFoodEditorProps {
  generation: number;
  corrected: (record: import("../../lib/nutrition/food.types").TCorrection) => void;
  duplicate: (food: TFood) => void;
  food: TFood;
  items: TFood[];
  save: (item: TFood) => Promise<void>;
  cancel: () => void;
  busy: boolean;
}

export interface IIngredientProps {
  part: TIngredient;
  index: number;
  candidates: TFood[];
  text?: string;
  update: (part: TIngredient, value: string) => void;
  remove: () => void;
}

export interface IPortionControlProps {
  value: TPortionValue;
  change: (value: TPortionValue) => void;
  usual?: number | null;
  label?: string;
  compact?: boolean;
  expanded?: boolean;
  disabled?: boolean;
}

export interface IPortionsProps {
  onSource: (id: string) => void;
  rows: TFoodEntry[];
  foods: TFood[];
  today: string;
  save: (items: TFoodEntry[]) => Promise<void>;
  cancel: () => void;
  busy: boolean;
}

export interface IJournalRowProps {
  row: TFoodEntry;
  edit: () => void;
  repeat: () => void;
  group?: () => void;
  remove: () => void;
}

export interface IDayStatusProps {
  date: string;
  today: string;
  marked: boolean;
  generation: number;
}
