import type { TDraft, TDraftRow } from "../../lib/workout/workout.types";
import type { TExercise, TSet, TMetric } from "../../lib/db";

export interface IWorkoutEditorProps {
  initial: TDraft;
  generation: number;
  exercises: TExercise[];
  sets: TSet[];
  revision: number;
}

export interface IWorkoutRowProps {
  row: TDraftRow;
  index: number;
  metric: TMetric;
  previous: string;
  onChange: (row: TDraftRow) => void;
  remove: () => void;
}
