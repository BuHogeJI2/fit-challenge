import type { TFoodEntry, TNutrients, TFoodBreak } from "./food.types";
import { sumPortions } from "./nutrients";
import { addDays, differenceInDays } from "../dates";

export type TSchedule = { incomplete: Set<string>; breaks?: TFoodBreak[] };
export type TDayFilter = TSchedule & { today: string; all: boolean };
export type TDayMode = "Automatic" | "Incomplete" | "Not tracking";

export function scheduledBreak(date: string, schedule: TSchedule) {
  return schedule.breaks?.find((row) => row.start <= date && date <= row.end);
}

export function dayMode(date: string, schedule: TSchedule): TDayMode {
  const planned = scheduledBreak(date, schedule);
  if (planned && !planned.exceptions.includes(date)) return "Not tracking";
  return schedule.incomplete.has(date) ? "Incomplete" : "Automatic";
}

export function resolveDay(date: string, today: string, logged: boolean, schedule: TSchedule) {
  const mode = dayMode(date, schedule);
  if (mode !== "Automatic") return mode;
  if (!logged || date > today) return "No data";
  return date === today ? "In progress" : "Included";
}

export type TDayStatus = ReturnType<typeof resolveDay>;

export function countsForAverage(status: TDayStatus, all: boolean) {
  return status === "Included" || (all && (status === "Incomplete" || status === "In progress"));
}

export function trackingCoverage(start: string, end: string, filter: TDayFilter, logged: Set<string>) {
  const { today, incomplete, breaks = [] } = filter;
  const last = end < today ? end : today > start ? addDays(today, -1) : null;
  const finished = (date: string) => date >= start && date <= end && date < today;
  const completed = last ? Math.max(0, differenceInDays(last, start) + 1) : 0;
  const full = [...logged].filter((date) => finished(date) && dayMode(date, filter) === "Automatic").length;
  const partial = [...incomplete].filter(
    (date) => finished(date) && dayMode(date, filter) === "Incomplete",
  ).length;

  let paused = 0;
  for (const row of breaks) {
    if (!last || row.end < start || row.start > last) continue;
    const from = row.start < start ? start : row.start;
    const to = row.end > last ? last : row.end;
    paused += differenceInDays(to, from) + 1 - row.exceptions.filter(finished).length;
  }

  return {
    completed,
    full,
    partial,
    paused,
    empty: completed - full - partial - paused,
    limited: completed > 0 && full * 2 < completed,
    percent: completed ? Math.round((full * 100) / completed) : null,
  };
}

export function knownAmount(rows: TFoodEntry[], key: keyof TNutrients) {
  return sumPortions(rows.filter((row) => row.snapshot[key] !== null))[key];
}

export function pauseMarkers(start: string, end: string, filter: TDayFilter) {
  const markers: string[] = [];
  const stride = Math.max(1, Math.floor((differenceInDays(end, start) + 1) / 300));
  for (const row of filter.breaks ?? []) {
    const from = row.start < start ? start : row.start;
    const to = row.end > end ? end : row.end;
    if (to < from) continue;
    const exceptions = new Set(row.exceptions);
    const length = differenceInDays(to, from) + 1;
    for (let i = 0; i < length; i += stride) {
      const date = addDays(from, i);
      if (!exceptions.has(date)) markers.push(date);
    }
  }
  return markers;
}
