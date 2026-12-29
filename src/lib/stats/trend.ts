import { niceTicks } from "../charts";
import { addDays, differenceInDays } from "../dates";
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

export function trendTicks(low: number, high: number, bars: boolean, precision: number) {
  const inset = Math.max(precision ? 0.3 : 1, (high - low) * 0.06);
  const min = bars ? 0 : Math.max(0, low - inset);
  const max = bars ? high || 1 : high + inset;
  const build = (count: number) =>
    niceTicks(min, max, count).filter((tick) => precision || Number.isInteger(tick));
  const base = build(6);
  const ticks = base.length < 3 ? build(8) : base;
  return { min, max, ticks };
}

export function dateTicks(start: string, end: string) {
  const span = differenceInDays(end, start);
  const count = span <= 10 ? Math.min(span, 3) : 4;
  return Array.from({ length: count + 1 }, (_, i) => {
    const day = count ? Math.round((i * span) / count) : 0;
    return { date: addDays(start, day), ratio: span ? day / span : 0.5 };
  });
}
