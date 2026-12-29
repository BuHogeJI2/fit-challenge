import type { TNutrients } from "./food.types";
import { validGrams, nutrientKeys, sumPortions } from "./nutrients";
import { parseDecimal } from "../numbers";

export type TBasis = "g" | "ml";
export type TUnit = TBasis | "pc";
export type TMeasure = { amount: number; unit: TUnit; basis: TBasis; factor: number; resolved: number };

export function measure(amount: number, unit: TUnit, basis: TBasis, factor?: number | null): TMeasure {
  if (unit !== basis && unit !== "pc") throw Error("Select the label unit or provide a verified conversion.");
  const multiplier = unit === "pc" ? factor : 1;
  if (!validGrams(amount) || !validGrams(multiplier) || !validGrams(amount * multiplier))
    throw Error("Enter a positive amount and matching amount per piece.");
  return { amount, unit, basis, factor: multiplier, resolved: amount * multiplier };
}

export function parseAmount(text: string) {
  const amount = parseDecimal(text);
  if (!validGrams(amount)) throw Error("Enter a positive quantity.");
  return amount;
}

export function measuredNutrition(nutrients: TNutrients, portion: TMeasure) {
  const values = sumPortions([{ grams: portion.resolved, snapshot: nutrients }]);
  if (nutrientKeys.some((key) => values[key] !== null && values[key]! > Number.MAX_SAFE_INTEGER))
    throw Error("Portion too large.");
  return values;
}

export function cookedNutrition(parts: { nutrients: TNutrients; portion: TMeasure }[], yieldGrams: number) {
  if (!parts.length) throw Error("Add an ingredient.");
  return sumPortions(
    parts.map(({ nutrients, portion }) => ({ snapshot: nutrients, grams: portion.resolved })),
    yieldGrams,
  );
}
