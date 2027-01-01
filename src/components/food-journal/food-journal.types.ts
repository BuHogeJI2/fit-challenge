import type {
  TPortionDraft,
  TCorrection,
  TPortionValue,
  TFood,
  TFoodEntry,
  TIngredient,
} from "../../lib/nutrition/food.types";

import type { TFoodSchedule } from "../../lib/db/food-days.repo";

export interface IFoodSummaryProps {
  schedule: TFoodSchedule;
  editStatus?: () => void;
  date: string;
  log: () => void;
  compact?: boolean;
}

export interface IFoodLogProps {
  restored?: TPortionDraft;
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
  corrected: (record: TCorrection) => void;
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
  session?: {
    draft: TPortionDraft;
    change: (patch: Partial<TPortionDraft>) => void;
    onSource: () => void;
    blocked: boolean;
    deleted: boolean;
  };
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

export interface IBreakEditorProps extends IDayStatusProps {
  plan?: import("../../lib/nutrition/food.types").TFoodBreak;
  back: () => void;
}

export interface IDayStatusProps {
  date: string;
  schedule: TFoodSchedule;
  close: () => void;
}

export interface IPortionSessionProps extends Pick<IFoodLogProps, "close" | "remove" | "restored" | "today"> {
  row: TFoodEntry;
  foods: TFood[];
  recent: TFoodEntry[];
  generation: number;
  repeat: (row: TFoodEntry) => void;
}
