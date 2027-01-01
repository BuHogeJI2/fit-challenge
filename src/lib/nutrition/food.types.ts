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

export type TFoodBreak = {
  id: string;
  revision: number;
  start: string;
  end: string;
  exceptions: string[];
};

export type TFoodDay = { date: string; incomplete: true };

export type TFoodState = { foods: TFood[]; foodLog: TFoodEntry[]; foodVersions: TFood[] };
export type TPortionValue = {
  text: string;
  unit: TUnit;
  basis: TBasis;
  factor: number | null;
  resolved: number | null;
};

export type TPortionDraft = {
  id: string;
  revision: number;
  original: TFoodEntry;
  date: string;
  section: string;
  custom: string;
  value: TPortionValue;
  scroll: number;
  focus: string;
  route: string;
  sourceFactor: number | null;
};

type TTotals = { before: TNutrients; after: TNutrients };
export type TImpactDay = TTotals & { date: string; meals: (TTotals & { section: string })[] };

export type TCorrection = {
  dates?: TImpactDay[];
  revertedAt?: string;
  id: string;
  source: string;
  createdAt: string;
  before: TFoodState;
  after: TFoodState;
  undone: boolean;
};
