import type { TPortionDraft, TFoodBreak, TFoodDay, TCorrection, TFood, TFoodEntry } from "../nutrition/food.types";
import type { TDraft } from "../workout/workout.types";
import type { TExercise, TSet, TSettingRecord, TTraining, TWeightEntry } from "../db";

export type TBackupData = {
  portionDrafts?: TPortionDraft[];
  foodBreaks?: TFoodBreak[];
  foodDays?: TFoodDay[];
  foodVersions?: TFood[];
  corrections?: TCorrection[];
  foods?: TFood[];
  foodLog?: TFoodEntry[];
  drafts?: TDraft[];
  weightEntries: TWeightEntry[];
  exercises: TExercise[];
  trainings: TTraining[];
  sets: TSet[];
  settings: TSettingRecord[];
};

export type TBackupFile = {
  app: "fit";
  schemaVersion: 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
  exportedAt: string;
  data: TBackupData;
};

export type TBackupCounts = { [K in keyof TBackupData]: number };

export type TParseBackupResult =
  | { ok: true; data: TBackupData; counts: TBackupCounts; exportedAt: string }
  | { ok: false; errors: string[] };
