import type { TFoodBreak } from "./food.types";
import type { TSchedule, TDayMode } from "./day-status";
import { scheduledBreak } from "./day-status";
import { addDays, parseDateKey } from "../dates";

export type TPlanChange =
  | { kind: "day"; date: string; mode: TDayMode }
  | { kind: "range"; start: string; end: string; id?: string }
  | { kind: "cancel"; date: string; id: string }
  | { kind: "resume"; date: string; id: string };

export function validBounds(start: string, end: string) {
  return !!parseDateKey(start) && !!parseDateKey(end) && start <= end && end < "9999-12-31";
}

export function validBreaks(input: unknown): input is TFoodBreak[] {
  if (!Array.isArray(input)) return false;
  const ids = new Set<string>();
  for (const row of input) {
    if (
      !row ||
      typeof row !== "object" ||
      Object.keys(row).sort().join(" ") !== "end exceptions id revision start" ||
      typeof row.id !== "string" ||
      !row.id.trim() ||
      ids.has(row.id) ||
      !Number.isSafeInteger(row.revision) ||
      row.revision < 1 ||
      typeof row.start !== "string" ||
      typeof row.end !== "string" ||
      !validBounds(row.start, row.end) ||
      !Array.isArray(row.exceptions) ||
      new Set(row.exceptions).size !== row.exceptions.length ||
      !row.exceptions.every(
        (date: unknown) =>
          typeof date === "string" && parseDateKey(date) && date >= row.start && date <= row.end,
      )
    )
      return false;
    ids.add(row.id);
  }
  return [...input]
    .sort((a, b) => a.start.localeCompare(b.start))
    .every((row, i, rows) => !i || rows[i - 1].end < row.start);
}

export function previewBreak(rows: TFoodBreak[], start: string, end: string, id?: string) {
  const overlaps = rows.filter((row) => row.id !== id && row.start <= end && start <= row.end);
  for (const row of overlaps) {
    if (row.start < start) start = row.start;
    if (row.end > end) end = row.end;
  }
  return { start, end, overlaps };
}

export function restartDate(date: string, schedule: TSchedule) {
  let next = date;
  while (true) {
    const row = scheduledBreak(next, schedule);
    if (!row || row.exceptions.includes(next)) return next;
    const exception = row.exceptions.filter((d) => d > next).sort()[0];
    if (exception) return exception;
    next = addDays(row.end, 1);
  }
}

function resized(row: TFoodBreak, start: string, end: string) {
  return {
    ...row,
    start,
    end,
    revision: row.revision + 1,
    exceptions: row.exceptions.filter((date) => date >= start && date <= end),
  };
}

export function changeSchedule(rows: TFoodBreak[], change: TPlanChange, confirmed: boolean): TFoodBreak[] {
  if (change.kind === "range") {
    if (!validBounds(change.start, change.end)) throw Error("Check the first and last day.");
    const original = rows.find((row) => row.id === change.id);
    if (change.id && !original) throw Error("Reopen the schedule.");
    const { start, end, overlaps } = previewBreak(rows, change.start, change.end, change.id);
    if (overlaps.length && !confirmed) throw Error("Confirm the combined dates.");
    const merged = original ? [original, ...overlaps] : overlaps;
    const base = merged[0] ?? { id: crypto.randomUUID(), revision: 0, exceptions: [], start, end };
    const updated = resized({ ...base, exceptions: merged.flatMap((row) => row.exceptions) }, start, end);
    return [...rows.filter((row) => !merged.includes(row)), updated];
  }

  if (change.kind === "cancel") {
    const plan = rows.find((row) => row.id === change.id);
    if (!plan || plan.start <= change.date) throw Error("Only a future break can be cancelled.");
    return rows.filter((row) => row !== plan);
  }

  const { date } = change;
  const current = scheduledBreak(date, { breaks: rows, incomplete: new Set() });
  const rest = rows.filter((row) => row !== current);
  if (change.kind === "resume") {
    if (!current || current.id !== change.id || current.exceptions.includes(date))
      throw Error("Reopen the schedule.");
    return date === current.start ? rest : [...rest, resized(current, current.start, addDays(date, -1))];
  }
  if (change.mode === "Not tracking") {
    if (!current)
      return [...rows, { id: crypto.randomUUID(), start: date, end: date, revision: 1, exceptions: [] }];
    return [
      ...rest,
      {
        ...current,
        revision: current.revision + 1,
        exceptions: current.exceptions.filter((d) => d !== date),
      },
    ];
  }
  if (!current || current.start === current.end) return rest;
  return [
    ...rest,
    { ...current, revision: current.revision + 1, exceptions: [...new Set([...current.exceptions, date])] },
  ];
}
