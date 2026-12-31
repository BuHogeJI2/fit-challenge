import type { TFoodEntry, TFood, TPortionValue } from "./food.types";
import { parseDecimal } from "../numbers";
import { validGrams } from "./nutrients";
import type { TUnit } from "./units";

const choices = { g: [50, 100, 150, 200], ml: [100, 200, 250, 500], pc: [0.5, 1, 2, 3] };
const steps = { g: 5, ml: 10, pc: 0.5 };
export const unitNames = { g: "Grams", ml: "Milliliters", pc: "Pieces" };

export function multiplier(value: TPortionValue) {
  return value.unit === "pc" ? (value.factor ?? 0) : 1;
}

export function equivalent(amount: number) {
  const text = String(Number(amount.toFixed(2)));
  return { text, approximate: Number(text) !== amount };
}

export function setResolved(value: TPortionValue, resolved: number, unit: TUnit = value.unit) {
  const next = { ...value, resolved, unit };
  return { ...next, text: equivalent(resolved / multiplier(next)).text };
}

export function portionValue(row: TFoodEntry, food?: TFood): TPortionValue {
  const { measurement: m } = row;
  const basis = m?.basis ?? food?.basis ?? "g";
  const factor = m?.unit === "pc" ? m.factor : (food?.gramsPerUnit ?? null);
  const unit = m?.unit ?? basis;
  const value = { unit, basis, factor, text: "", resolved: null };
  return validGrams(row.grams) ? setResolved(value, row.grams) : value;
}

export function typePortion(value: TPortionValue, text: string) {
  const amount = parseDecimal(text);
  const resolved = (amount ?? 0) * multiplier(value);
  return { ...value, text, resolved: validGrams(amount) && validGrams(resolved) ? resolved : null };
}

export function stepPortion(value: TPortionValue, direction: number) {
  if (!value.resolved) return null;
  const next = value.resolved + direction * steps[value.unit] * multiplier(value);
  return validGrams(next) ? setResolved(value, next) : null;
}

export function quickAmounts(value: TPortionValue, usual?: number | null) {
  const factor = multiplier(value);
  const amounts = choices[value.unit].map((n) => n * factor);
  if (usual) amounts.push(usual);
  return [...new Set(amounts.filter(validGrams))];
}

export function applyPortion(row: TFoodEntry, value: TPortionValue) {
  const { resolved, unit, basis } = value;
  if (!resolved) throw Error("Enter a positive portion.");
  if (
    resolved === row.grams &&
    (row.measurement?.unit ?? "g") === unit &&
    (unit !== "pc" || row.measurement?.factor === value.factor)
  )
    return row;
  const factor = multiplier(value);
  const raw = parseDecimal(value.text);
  const amount = raw && raw * factor === resolved ? raw : resolved / factor;
  if (!validGrams(amount)) throw Error("Check the conversion.");
  return { ...row, grams: resolved, measurement: { unit, basis, amount, factor, resolved } };
}
