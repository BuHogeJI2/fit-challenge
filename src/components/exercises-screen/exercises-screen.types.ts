import type { TExercise, TTraining, TSet } from "../../lib/db";
import type { TSavedEntry } from "../../lib/motion";

export type TTrainingView = "history" | "week" | "library";

export interface IExerciseRowProps {
  exercise: TExercise;
  sets: TSet[];
  todayKey: string;
  returnTo: string;
  savedEntry?: TSavedEntry | null;
}

export interface IHistoryProps {
  today: string;
  trainings: TTraining[];
  exercises: TExercise[];
  sets: TSet[];
  limit: number;
  more: () => void;
}
