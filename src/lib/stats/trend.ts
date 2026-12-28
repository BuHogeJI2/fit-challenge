import { addDays } from "../dates";
import type { TWeightEntry } from "../db";

export const periods = { "1W": 7, "1M": 30, "3M": 90, All: null };
export type TPeriod = keyof typeof periods;

export const readPeriod = (value: string | null, fallback: TPeriod = "1M"): TPeriod =>
  value && Object.hasOwn(periods, value) ? (value as TPeriod) : fallback;

export const startOfPeriod = (period: TPeriod, end: string, first: string) => {
  const count = periods[period];
  return count === null ? (first < end ? first : end) : addDays(end, 1 - count);
};

export function weightTrend(entries: TWeightEntry[], period: TPeriod, end: string) {
  const start = startOfPeriod(period, end, entries[0]?.date ?? end);
  let rolling = 0;
  let left = 0;
  let sum = 0;
  const points = [];
  for (const [i, entry] of entries.entries()) {
    if (entry.date > end) break;
    const floor = addDays(entry.date, -6);
    rolling += Math.round(entry.weightKg * 10);
    while (entries[left].date < floor) rolling -= Math.round(entries[left++].weightKg * 10);
    if (entry.date < start) continue;
    sum += Math.round(entry.weightKg * 10);
    points.push({ date: entry.date, value: entry.weightKg, mean: rolling / (i - left + 1) / 10, entry });
  }
  const count = points.length;
  return {
    start,
    end,
    points,
    count,
    latest: entries.at(-1),
    mean: count ? sum / count / 10 : null,
    change: count > 1 ? Math.round((points[count - 1].value - points[0].value) * 10) / 10 : null,
  };
}
