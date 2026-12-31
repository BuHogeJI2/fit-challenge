import { parseDateKey } from "../dates";
import { createId } from "../db/record-fields";
import { normalizeSetValues } from "../db/set-values";
import type { TExercise, TMetric, TSet } from "../db/db.types";
import { parseDecimal } from "../numbers";
import type { TDraft, TDraftRow } from "./workout.types";

export function emptyDraft(date: string): TDraft {
  return { key: "active", id: createId(), revision: 0, date, name: "", note: "", blocks: [] };
}

export const previousRows = (sets: TSet[], exerciseId: string, date: string) => {
  const history = sets
    .filter((row) => row.exerciseId === exerciseId && row.date <= date)
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id),
    );
  const recent = history[0]?.trainingId;
  return history
    .filter((row) => row.trainingId === recent)
    .reverse()
    .sort(
      (left, right) =>
        (left.blockIndex ?? Infinity) - (right.blockIndex ?? Infinity) ||
        (left.rowIndex ?? Infinity) - (right.rowIndex ?? Infinity),
    );
};

export function copyRow(source?: TDraftRow | TSet): TDraftRow {
  const row: TDraftRow = {
    id: createId(),
    completed: false,
    reps: "",
    load: "",
    minutes: "",
    seconds: "",
    note: "",
  };
  if (!source) return row;
  if ("load" in source)
    return { ...row, reps: source.reps, load: source.load, minutes: source.minutes, seconds: source.seconds };
  const time = source.seconds ?? source.durationSeconds;
  return {
    ...row,
    reps: source.reps?.toString() ?? "",
    load: source.weightKg?.toString() ?? "",
    minutes: time ? String(Math.floor(time / 60)) : "",
    seconds: time ? String(time % 60) : "",
  };
}

function whole(text: string) {
  if (!/^\d+$/.test(text) || !Number.isSafeInteger(Number(text))) throw Error("Enter whole numbers.");
  return Number(text);
}

export function readConfirmed(metric: TMetric, row: TDraftRow) {
  const timed = metric === "time" || metric === "session";
  const seconds =
    timed && (row.minutes || row.seconds) ? whole(row.minutes || "0") * 60 + whole(row.seconds || "0") : null;
  if (timed && Number(row.seconds) > 59) throw Error("Seconds must be under 60.");
  const load = parseDecimal(row.load);
  if (metric === "reps_weight" && load !== null && Math.abs(load * 100 - Math.round(load * 100)) > 1e-7) {
    throw Error("Enter at most two decimal places.");
  }
  return normalizeSetValues(metric, {
    reps: timed ? null : whole(row.reps),
    weightKg: metric === "reps_weight" ? load : null,
    seconds: metric === "time" ? seconds : null,
    ...(metric === "session" && seconds !== null ? { durationSeconds: seconds } : {}),
  });
}

const exact = (object: unknown, keys: string): object is Record<string, unknown> =>
  Boolean(object) &&
  typeof object === "object" &&
  !Array.isArray(object) &&
  Object.keys(object!).sort().join(" ") === keys;

export const validStartTime = (time: unknown): time is string =>
  typeof time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);

export function validDraft(value: unknown, exercises: TExercise[], timed = true): value is TDraft {
  const used = new Set<string>();
  const unique = (id: unknown) => {
    if (typeof id !== "string" || !id.trim() || used.has(id)) return false;
    used.add(id);
    return true;
  };
  if (
    !(exact(value, "blocks date id key name note revision") ||
      (timed && exact(value, "blocks date id key name note revision startTime") && validStartTime(value.startTime))) ||
    value.key !== "active" ||
    !unique(value.id) ||
    !Number.isSafeInteger(value.revision) ||
    Number(value.revision) < 0 ||
    typeof value.date !== "string" ||
    !parseDateKey(value.date) ||
    typeof value.name !== "string" ||
    value.name.length > 60 ||
    typeof value.note !== "string" ||
    !Array.isArray(value.blocks)
  )
    return false;
  return value.blocks.every((block) => {
    if (
      !exact(block, "exerciseId id metric name rows") ||
      !unique(block.id) ||
      typeof block.name !== "string" ||
      typeof block.exerciseId !== "string" ||
      !exercises.some((e) => e.id === block.exerciseId) ||
      !["reps", "reps_weight", "time", "session"].includes(String(block.metric)) ||
      typeof block.metric !== "string" ||
      !Array.isArray(block.rows)
    )
      return false;
    return block.rows.every((row) => {
      if (
        !exact(row, "completed id load minutes note reps seconds") ||
        !unique(row.id) ||
        typeof row.completed !== "boolean" ||
        !["load", "minutes", "seconds", "note", "reps"].every((key) => typeof row[key] === "string")
      )
        return false;
      if (!row.completed) return true;
      try {
        readConfirmed(block.metric as TMetric, row as TDraftRow);
        return true;
      } catch {
        return false;
      }
    });
  });
}
