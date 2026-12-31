import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { getSettings, saveRange, DEFAULT_SETTINGS } from "../db/settings.repo";
import type { TRangeKey } from "../db/db.types";
import { readPeriod, type TPeriod } from "./trend";

export function useProgressRange(key: TRangeKey, params: URLSearchParams, update: (next: TPeriod) => void) {
  const settings = useLiveQuery(getSettings, []);
  const [error, fail] = useState("");
  const period = readPeriod(params.get("range"), (settings ?? DEFAULT_SETTINGS)[key]);

  function selectRange(next: TPeriod) {
    update(next);
    fail("");
    void saveRange(key, next).catch(() => fail("Could not remember the period on this device."));
  }

  return { period, selectRange, error, settings };
}
