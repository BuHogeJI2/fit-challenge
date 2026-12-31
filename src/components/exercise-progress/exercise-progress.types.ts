import type { TExercise, TSet, TTraining } from "../../lib/db";

export interface IExerciseProgressProps {
  exercise: TExercise;
  sets: TSet[];
  allSets: TSet[];
  exercises: TExercise[];
  today: string;
  trainings: TTraining[];
}
