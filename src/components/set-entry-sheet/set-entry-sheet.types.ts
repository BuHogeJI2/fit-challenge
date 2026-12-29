import type { TExercise, TSet, TSetValues, TTraining, TTrainingTarget } from "../../lib/db";

import type { TDraftTarget } from "../../lib/db/workout.repo";

export type TDestination = TTrainingTarget | TDraftTarget;

export type TReadResult = { ok: true; values: TSetValues } | { ok: false; error: string };

export type TSetSheetState =
  | {
      mode: "new";
      operationId?: string;
      exerciseId?: string;
      trainingId?: string;
      date?: string;
      values?: TSetValues;
    }
  | { mode: "edit"; set: TSet }
  | null;

export interface ISetEntryFormProps {
  ready: boolean;
  operationId?: string;
  chooseActivity?: () => void;
  exercise: TExercise;
  set: TSet | null;
  sets: TSet[];
  todayKey: string;
  date: string;
  onDateChange: (date: string) => void;
  trainings: TTraining[];
  exercises: TExercise[];
  active?: TDraftTarget;
  onDraftSaved: () => void;
  target?: TDestination;
  onTargetChange: (target: TDestination) => void;
  fixedTraining: boolean;
  values?: TSetValues;
  onSaved: (set: TSet) => void;
  onDelete?: (set: TSet) => Promise<void>;
}

export interface ISetEntryBodyProps extends ISetEntrySheetProps {
  trainings: TTraining[];
  onExerciseChange: (exerciseId: string) => void;
  exercise?: TExercise;
  recentExercises: TExercise[];
}

export interface ISetEntrySheetProps {
  chooseActivity?: () => void;
  state: TSetSheetState;
  exercises: TExercise[];
  sets: TSet[];
  todayKey: string;
  onClose: () => void;
  onSaved: (set: TSet) => void;
  onDelete?: (set: TSet) => Promise<void>;
}
