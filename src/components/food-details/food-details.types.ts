import type { TFood } from "../../lib/nutrition/food.types";
export interface IDetails {
  food: TFood;
  foods: TFood[];
  generation: number;
  add: (f: TFood) => void;
  edit: (f: TFood) => void;
  duplicate: (f: TFood) => void;
  pin: (food: TFood) => void;
  archive: (f: TFood) => void;
  back: () => void;
  notice: string;
}
