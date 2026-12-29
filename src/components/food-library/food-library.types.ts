import type { TFood } from "../../lib/nutrition/food.types";
export interface ILibraryProps {
  open: (food?: TFood) => void;
}
