import { exact } from "../nutrition/validate";

export type TPreset = { name: string; rounds: number; work: number; rest: number; prepare: number };
export type TClock = { elapsed: number; since: number | null };
export type TStage = "Prepare" | "Work" | "Rest" | "Complete";
export type TCue = Exclude<TStage, "Prepare"> | "Warning";
export type TFrame = { stage: TStage; round: number; left: number };

export const defaults: TPreset = { name: "Bag", rounds: 6, work: 180, rest: 60, prepare: 10 };

export const totalSeconds = (setup: TPreset) => setup.rounds * setup.work + (setup.rounds - 1) * setup.rest;

export function validPreset(item: unknown): item is TPreset {
  const within = (value: unknown, min: number, max: number) =>
    Number.isInteger(value) && Number(value) >= min && Number(value) <= max;
  return (
    exact(item, "name prepare rest rounds work") &&
    typeof item.name === "string" &&
    item.name.length <= 60 &&
    !!item.name.trim() &&
    within(item.rounds, 1, 999) &&
    within(item.work, 1, 5999) &&
    within(item.rest, 0, 5999) &&
    within(item.prepare, 0, 5999)
  );
}

export function validPresets(rows: unknown): rows is TPreset[] {
  return (
    Array.isArray(rows) &&
    rows.every(validPreset) &&
    new Set(rows.map((item) => item.name.trim().toLowerCase())).size === rows.length
  );
}

export const elapsedAt = (clock: TClock, current: number) =>
  clock.elapsed + (clock.since === null ? 0 : Math.max(0, current - clock.since));

export function readFrame(setup: TPreset, elapsedMs: number): TFrame {
  const elapsed = Math.floor(elapsedMs / 1000) - setup.prepare;
  if (elapsed < 0) return { stage: "Prepare", round: 1, left: -elapsed };
  if (elapsed >= totalSeconds(setup)) return { stage: "Complete", round: setup.rounds, left: 0 };
  const cycle = setup.work + setup.rest;
  const round = Math.floor(elapsed / cycle) + 1;
  const within = elapsed % cycle;
  return within < setup.work
    ? { round, stage: "Work", left: setup.work - within }
    : { round, stage: "Rest", left: cycle - within };
}

export const finalSeconds = (frame: TFrame, setup: TPreset) =>
  frame.stage === "Work" && setup.work > 10 && frame.left <= 10;

export const cue = (before: TFrame | null, after: TFrame, setup: TPreset): TCue | null => {
  if (after.stage === "Prepare") return null;
  if (
    finalSeconds(after, setup) &&
    after.left === 10 &&
    (before?.stage !== "Work" || before.round !== after.round || before.left > 10)
  )
    return "Warning";
  if (!before || before.stage !== after.stage || before.round !== after.round) return after.stage;
  return null;
};

export const clockText = (duration: number) =>
  String(Math.floor(duration / 60)).padStart(2, "0") + ":" + String(duration % 60).padStart(2, "0");

export function readClock(value: string) {
  const match = /^(\d{1,2}):([0-5]\d)$/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : NaN;
}

export function nextInterval(setup: TPreset, frame: TFrame) {
  if (frame.stage === "Complete") return null;
  if (frame.stage === "Work") {
    if (frame.round === setup.rounds) return "Finish";
    if (setup.rest) return "Rest " + clockText(setup.rest);
  }
  return "Work " + clockText(setup.work);
}

export const samePreset = (a: TPreset, b: TPreset) =>
  a.name === b.name &&
  a.rounds === b.rounds &&
  a.work === b.work &&
  a.rest === b.rest &&
  a.prepare === b.prepare;
