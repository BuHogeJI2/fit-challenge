import type { TPortionDraft, TFood, TFoodEntry, TNutrients, TFoodState } from "./food.types";
import { validGrams, nutrientKeys, sumPortions } from "./nutrients";
import { parseDateKey } from "../dates";
import { measure } from "./units";
import { equivalent } from "./portion-value";
import { parseDecimal } from "../numbers";

export const exact = (object: unknown, keys: string): object is Record<string, unknown> =>
  Boolean(object) &&
  typeof object === "object" &&
  !Array.isArray(object) &&
  Object.keys(object!).sort().join(" ") === keys;

const fields = (
  value: unknown,
  keys: string,
  optional: string,
  legacy = false,
): value is Record<string, unknown> => {
  if (!value || typeof value !== "object") return false;
  const present = legacy ? [] : optional.split(" ").filter((key) => Object.hasOwn(value, key));
  return exact(value, [...keys.split(" "), ...present].sort().join(" "));
};
const name = (value: unknown): value is string => typeof value === "string" && !!value.trim();
const revision = (v: unknown) => Number.isSafeInteger(v) && Number(v) > 0;
const nutrients = (n: unknown): n is TNutrients =>
  exact(n, "carbs fat kcal protein") &&
  nutrientKeys.every((k) => n[k] === null || n[k] === 0 || validGrams(n[k]));
const time = (v: unknown) =>
  typeof v === "string" && Number.isFinite(Date.parse(v)) && new Date(v).toISOString() === v;

function quantity(row: Record<string, unknown>) {
  const m = row.measurement;
  if (!validGrams(row.grams) || ("sourceVersion" in row && !revision(row.sourceVersion))) return false;
  if (!("measurement" in row)) return true;
  if (
    !exact(m, "amount basis factor resolved unit") ||
    !(m.basis === "g" || m.basis === "ml") ||
    !(m.unit === m.basis || m.unit === "pc") ||
    !validGrams(m.amount) ||
    !validGrams(m.factor)
  )
    return false;
  try {
    const actual = measure(m.amount, m.unit === "pc" ? "pc" : m.basis, m.basis, m.factor);
    return m.resolved === row.grams && actual.factor === m.factor &&
      (actual.resolved === m.resolved || (m.unit === "pc" && m.amount === row.grams / m.factor));
  } catch {
    return false;
  }
}

export function validFood(input: unknown, legacy = false): input is TFood {
  if (
    !fields(
      input,
      "archived brand gramsPerUnit id ingredients kind name nutrients revision unit usual yieldGrams",
      "basis pinned usualUnit",
      legacy,
    ) ||
    !name(input.name) ||
    !name(input.id) ||
    typeof input.brand !== "string" ||
    typeof input.unit !== "string" ||
    !revision(input.revision) ||
    typeof input.archived !== "boolean" ||
    !(input.usual === null || validGrams(input.usual)) ||
    !nutrients(input.nutrients) ||
    !Array.isArray(input.ingredients) ||
    !input.ingredients.every(
      (part) =>
        fields(part, "grams ref", "measurement sourceVersion", legacy) && name(part.ref) && quantity(part),
    )
  )
    return false;
  if (input.unit.trim() ? !validGrams(input.gramsPerUnit) : input.gramsPerUnit !== null) return false;
  if ("pinned" in input && typeof input.pinned !== "boolean") return false;
  if ("basis" in input && input.basis !== "g" && !(input.kind === "product" && input.basis === "ml"))
    return false;
  if (
    "usualUnit" in input &&
    input.usualUnit !== (input.basis ?? "g") &&
    !(input.usualUnit === "pc" && validGrams(input.gramsPerUnit))
  )
    return false;
  const calculated = input.kind === "recipe";
  if (calculated ? !validGrams(input.yieldGrams) : input.yieldGrams !== null) return false;
  if (input.kind === "meal")
    return input.ingredients.length > 0 && Object.values(input.nutrients).every((n) => n === null);
  return calculated
    ? input.ingredients.length > 0
    : (input.kind === "manual" || input.kind === "product") && input.ingredients.length === 0;
}

export function validFoodEntry(input: unknown, legacy = false): input is TFoodEntry {
  if (
    !fields(
      input,
      "batch createdAt date grams id name ref revision section snapshot",
      "measurement sourceVersion templateId unresolved",
      legacy,
    ) ||
    !name(input.id) ||
    !name(input.name) ||
    !name(input.ref) ||
    !name(input.section) ||
    !(input.batch === null || name(input.batch)) ||
    !revision(input.revision) ||
    typeof input.date !== "string" ||
    !parseDateKey(input.date) ||
    !time(input.createdAt) ||
    !quantity(input) ||
    !nutrients(input.snapshot) ||
    ("templateId" in input && (!name(input.templateId) || !input.batch)) ||
    ("unresolved" in input && (input.unresolved !== true || "sourceVersion" in input))
  )
    return false;
  try {
    sumPortions([input as TFoodEntry]);
    return true;
  } catch {
    return false;
  }
}

function links(food: TFood, definitions: Map<string, TFood>) {
  return food.ingredients.every((part) => {
    const target = definitions.get(part.ref);
    return (
      target &&
      target.kind !== "meal" &&
      (food.kind !== "recipe" || target.kind === "product") &&
      (part.measurement?.basis ?? "g") === (target.basis ?? "g")
    );
  });
}

export function validFoodData(foods: unknown, logs: unknown[], legacy = false): foods is TFood[] {
  if (
    !Array.isArray(foods) ||
    !foods.every((f): f is TFood => validFood(f, legacy)) ||
    !logs.every((r): r is TFoodEntry => validFoodEntry(r, legacy))
  )
    return false;
  const definitions = new Map(foods.map((row) => [row.id, row]));
  if (
    definitions.size !== foods.length ||
    new Set(logs.map((row) => row.id)).size !== logs.length ||
    !foods.every((f) => links(f, definitions))
  )
    return false;
  return logs.every((row) => {
    const item = definitions.get(row.ref);
    if (row.templateId && definitions.get(row.templateId)?.kind !== "meal") return false;
    return row.unresolved
      ? !item
      : !!item && item.kind !== "meal" && (row.measurement?.basis ?? "g") === (item.basis ?? "g");
  });
}

export const versionKey = (id: string, v: number) => JSON.stringify([id, v]);

function stateShape(s: unknown): s is TFoodState {
  if (
    !exact(s, "foodLog foodVersions foods") ||
    !Array.isArray(s.foods) ||
    !Array.isArray(s.foodVersions) ||
    !Array.isArray(s.foodLog)
  )
    return false;
  return (
    s.foods.every((f) => validFood(f)) &&
    s.foodVersions.every((f) => validFood(f)) &&
    s.foodLog.every((r) => validFoodEntry(r)) &&
    new Set(s.foods.map((f) => f.id)).size === s.foods.length &&
    new Set(s.foodLog.map((r) => r.id)).size === s.foodLog.length &&
    new Set(s.foodVersions.map((f) => versionKey(f.id, f.revision))).size === s.foodVersions.length
  );
}

function paired(before: TFoodState, after: TFoodState, source: string, extended: boolean) {
  function matches<T extends TFood | TFoodEntry>(a: T[], b: T[], increment: number) {
    return (
      a.length === b.length &&
      a.every((prior, i) => {
        const next = b[i];
        if (!next || next.revision !== prior.revision + increment) return false;
        if (extended && prior.id === source && "nutrients" in prior && "nutrients" in next) {
          if (
            next.id !== source ||
            next.kind !== prior.kind ||
            next.archived !== prior.archived ||
            next.pinned !== prior.pinned ||
            (next.basis ?? "g") !== (prior.basis ?? "g") ||
            next.kind === "meal"
          )
            return false;
          if (increment === 0) {
            const expected = {
              ...prior,
              nutrients: next.nutrients,
              ingredients: next.ingredients,
              yieldGrams: next.yieldGrams,
            };
            return JSON.stringify(expected) === JSON.stringify(next);
          }
          return true;
        }
        const expected =
          "snapshot" in prior && "snapshot" in next
            ? { ...prior, revision: next.revision, snapshot: next.snapshot }
            : "nutrients" in next
              ? { ...prior, revision: next.revision, nutrients: next.nutrients }
              : null;
        return JSON.stringify(expected) === JSON.stringify(next);
      })
    );
  }
  return (
    matches(before.foods, after.foods, 1) &&
    matches(before.foodVersions, after.foodVersions, 0) &&
    matches(before.foodLog, after.foodLog, 1)
  );
}

export function validPortionDraft(d: unknown): d is TPortionDraft {
  if (
    !exact(d, "custom date focus id original revision route scroll section sourceFactor value") ||
    !validFoodEntry(d.original) || d.original.id !== d.id || !revision(d.revision) ||
    typeof d.date !== "string" || (d.date !== "" && !parseDateKey(d.date)) ||
    typeof d.section !== "string" || typeof d.custom !== "string" ||
    typeof d.route !== "string" || typeof d.focus !== "string" || !Number.isFinite(d.scroll) ||
    !(d.sourceFactor === null || validGrams(d.sourceFactor))
  ) return false;
  const v = d.value;
  if (
    !exact(v, "basis factor resolved text unit") || typeof v.text !== "string" ||
    v.basis !== (d.original.measurement?.basis ?? "g") ||
    !(v.factor === null || validGrams(v.factor)) ||
    !(v.unit === v.basis || (v.unit === "pc" && validGrams(v.factor)))
  ) return false;
  if (v.resolved === null) return true;
  if (!validGrams(v.resolved)) return false;

  const factor = v.unit === "pc" ? Number(v.factor) : 1;
  const amount = parseDecimal(v.text);
  const converted = v.resolved / factor;
  return (validGrams(amount) && amount * factor === v.resolved) ||
    (validGrams(converted) && equivalent(converted).text === v.text);
}

function validDays(days: unknown, rows: TFoodEntry[]) {
  if (!Array.isArray(days)) return false;
  const dates = new Set(rows.map((r) => r.date));
  return days.every((day) => {
    if (!exact(day, "after before date meals") || typeof day.date !== "string" ||
        !dates.delete(day.date) || !nutrients(day.before) || !nutrients(day.after) ||
        !Array.isArray(day.meals)) return false;
    const sections = new Set(rows.filter((r) => r.date === day.date).map((r) => r.section));
    return day.meals.every((meal) =>
      exact(meal, "after before section") && typeof meal.section === "string" &&
      sections.delete(meal.section) && nutrients(meal.before) && nutrients(meal.after)
    ) && !sections.size;
  }) && !dates.size;
}

export function validHistory(
  foods: TFood[],
  entries: unknown[],
  versions: unknown,
  corrections: unknown,
  extended = true,
  snapshots = true,
) {
  const logs = entries as TFoodEntry[];
  if (
    !Array.isArray(versions) ||
    !versions.every((f): f is TFood => validFood(f)) ||
    !Array.isArray(corrections)
  )
    return false;
  const defs = new Map(foods.map((f) => [f.id, f]));
  const index = new Map(versions.map((f) => [versionKey(f.id, f.revision), f]));
  const resolves = (p: { ref: string; sourceVersion?: number }) =>
    p.sourceVersion === undefined || index.has(versionKey(p.ref, p.sourceVersion));
  if (
    index.size !== versions.length ||
    foods.some((f) => !index.has(versionKey(f.id, f.revision))) ||
    versions.some(
      (f) => defs.get(f.id)?.kind !== f.kind || !links(f, defs) || !f.ingredients.every(resolves),
    ) ||
    logs.some((r) => !resolves(r))
  )
    return false;
  return (
    corrections.every(
      (c) =>
        fields(c, "after before createdAt id source undone", "dates revertedAt", !snapshots) &&
        (!("revertedAt" in c) || (c.undone === true && time(c.revertedAt))) &&
        name(c.id) &&
        name(c.source) &&
        defs.has(c.source) &&
        time(c.createdAt) &&
        typeof c.undone === "boolean" &&
        stateShape(c.before) &&
        stateShape(c.after) &&
        (!("dates" in c) || validDays(c.dates, c.before.foodLog)) &&
        paired(c.before, c.after, c.source, extended) &&
        [c.before, c.after].every(
          (state) =>
            [...state.foodVersions, ...state.foods].every(
              (f) => defs.get(f.id)?.kind === f.kind && links(f, defs) && f.ingredients.every(resolves),
            ) && state.foodLog.every((row) => resolves(row) && defs.has(row.ref)),
        ) &&
        c.before.foods.some((f) => f.id === c.source) &&
        c.after.foods.some((f) => f.id === c.source),
    ) && new Set(corrections.map((c) => c.id)).size === corrections.length
  );
}
