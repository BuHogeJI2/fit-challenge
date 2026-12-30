import type { TBasis, TMeasure, TUnit } from "./units";
export type TNutrients = {
  kcal: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
};

export type TIngredient = { ref: string; grams: number; measurement?: TMeasure; sourceVersion?: number };

export type TFood = {
  id: string;
  name: string;
  brand: string;
  kind: "product" | "recipe" | "manual" | "meal";
  unit: string;
  gramsPerUnit: number | null;
  usual: number | null;
  nutrients: TNutrients;
  ingredients: TIngredient[];
  yieldGrams: number | null;
  archived: boolean;
  revision: number;
  basis?: TBasis;
  usualUnit?: TUnit;
  pinned?: boolean;
};

export type TFoodEntry = {
  id: string;
  date: string;
  section: string;
  batch: string | null;
  ref: string;
  name: string;
  grams: number;
  snapshot: TNutrients;
  createdAt: string;
  revision: number;
  sourceVersion?: number;
  measurement?: TMeasure;
  templateId?: string;
  unresolved?: true;
};

export type TFoodDay = { date: string; incomplete: true };

export type TFoodState = { foods: TFood[]; foodLog: TFoodEntry[]; foodVersions: TFood[] };
export type TCorrection = {
  id: string;
  source: string;
  createdAt: string;
  before: TFoodState;
  after: TFoodState;
  undone: boolean;
};
