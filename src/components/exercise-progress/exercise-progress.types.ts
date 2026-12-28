import type { TExercise, TSet, TTraining } from "../../lib/db";

export interface IExerciseProgressProps {
  exercise: TExercise;
  sets: TSet[];
  today: string;
  trainings: TTraining[];
}
