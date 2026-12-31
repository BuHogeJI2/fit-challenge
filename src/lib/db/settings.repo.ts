import type { TRangeKey } from "./db.types";
import type { TPeriod } from "../stats/trend";
import { validPresets, type TPreset } from "../timer/rounds";
import { db } from "./db";
import type { TSettingKey, TSettingRecord, TSettingValues } from "./db.types";
import { normalizeBodyWeightKg } from "./record-fields";

export const DEFAULT_SETTINGS: TSettingValues = {
  goalWeightKg: null,
  lastExportAt: null,
  appearance: "system",
  proteinGoal: null,
  presets: [],
  nutritionRange: "1W",
  weightRange: "1M",
  exerciseRange: "3M",
};

export const toSettingValues = (records: TSettingRecord[]): TSettingValues =>
  records.reduce<TSettingValues>((values, record) => ({ ...values, [record.key]: record.value }), {
    ...DEFAULT_SETTINGS,
  });

export const getSettings = async () => toSettingValues(await db.settings.toArray());

const putSetting = <K extends TSettingKey>(key: K, value: TSettingValues[K]) =>
  db.settings.put({ key, value } as TSettingRecord);

export const saveRange = (key: TRangeKey, value: TPeriod) => putSetting(key, value);

export const savePresets = async (rows: TPreset[]) => {
  if (!validPresets(rows)) throw Error("Invalid presets.");
  await putSetting("presets", rows);
};

export const setProteinGoal = async (value: number | null) => {
  if (value !== null && (!Number.isFinite(value) || value <= 0))
    throw Error("Enter a positive protein target.");
  await putSetting("proteinGoal", value);
};

export const setAppearance = (mode: TSettingValues["appearance"]) => putSetting("appearance", mode);

export const setGoalWeight = async (goalWeightKg: number | null) => {
  await putSetting(
    "goalWeightKg",
    goalWeightKg === null ? null : normalizeBodyWeightKg(goalWeightKg, "Goal weight"),
  );
};

export const setLastExportAt = async (lastExportAt: string) => {
  await putSetting("lastExportAt", lastExportAt);
};
