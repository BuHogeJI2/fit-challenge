import { formatSetValues } from "./exercise-text";
import { addDays } from "../dates";
import type { TExercise, TSet, TTraining } from "../db";
import { formatDuration, formatLoadValue, formatReps } from "../numbers";

export type TTrainingExercise = {
  exerciseId: string;
  exercise: TExercise | null;
  sets: TSet[];
  summary: string;
};

/** Groups training entries by exercise and describes each metric separately. */
export const getTrainingExercises = (
  sets: readonly TSet[],
  exercises: readonly TExercise[],
  separateBlocks = true,
): TTrainingExercise[] => {
  const grouped = new Map<string, TSet[]>();
  for (const set of [...sets].sort(
    (left, right) =>
      (left.blockIndex ?? Infinity) - (right.blockIndex ?? Infinity) ||
      (left.rowIndex ?? Infinity) - (right.rowIndex ?? Infinity) ||
      left.createdAt.localeCompare(right.createdAt) ||
      left.id.localeCompare(right.id),
  )) {
    const key = JSON.stringify([set.exerciseId, separateBlocks ? set.blockIndex : null]);
    const group = grouped.get(key) ?? [];
    group.push(set);
    grouped.set(key, group);
  }
  return [...grouped.values()]
    .map((entries) => {
      const exerciseId = entries[0].exerciseId;
      const exercise = exercises.find((item) => item.id === exerciseId) ?? null;
      let summary = `${entries.length} entr${entries.length === 1 ? "y" : "ies"}`;
      if (exercise?.metric === "session") {
        const timed = entries.filter((row) => row.durationSeconds);
        const duration = timed.reduce((total, row) => total + (row.durationSeconds ?? 0), 0);
        summary =
          `${entries.length} session${entries.length === 1 ? "" : "s"}` +
          (duration
            ? " · " +
              Number((duration / 60).toFixed(2)) +
              " min" +
              (timed.length < entries.length ? " (partial)" : "")
            : "");
      } else if (exercise?.metric === "time") {
        summary = `${entries.length} set${entries.length === 1 ? "" : "s"} · ${formatDuration(entries.reduce((total, set) => total + (set.seconds ?? 0), 0))}`;
      } else if (exercise?.metric === "reps") {
        summary = `${entries.length} set${entries.length === 1 ? "" : "s"} · ${formatReps(entries.reduce((total, set) => total + (set.reps ?? 0), 0))}`;
      } else if (exercise?.metric === "reps_weight") {
        const loads = new Map<number, number>();
        for (const set of entries) {
          if (set.weightKg !== null)
            loads.set(set.weightKg, (loads.get(set.weightKg) ?? 0) + (set.reps ?? 0));
        }
        summary = [...loads]
          .sort(([left], [right]) => left - right)
          .map(([load, reps]) => `${formatLoadValue(load)} kg · ${formatReps(reps)}`)
          .join(" · ");
      }
      return { exerciseId, exercise, sets: entries, summary };
    })
    .sort(
      (left, right) =>
        (left.sets[0].blockIndex ?? Infinity) - (right.sets[0].blockIndex ?? Infinity) ||
        (left.exercise?.name ?? "Unknown exercise").localeCompare(right.exercise?.name ?? "Unknown exercise"),
    );
};

/** Returns the explicit training name, its session exercise names, or a fallback. */
export const getTrainingTitle = (
  training: TTraining,
  sets: readonly TSet[],
  exercises: readonly TExercise[],
): string => {
  if (training.name) return training.name;
  const sessionIds = new Set(
    sets.filter((set) => set.trainingId === training.id).map((set) => set.exerciseId),
  );
  const names = exercises
    .filter((exercise) => exercise.metric === "session" && sessionIds.has(exercise.id))
    .map((exercise) => exercise.name);
  return names.length ? names.join(" + ") : "Training";
};

export function trainingDestination(
  training: TTraining,
  sets: readonly TSet[],
  exercises: readonly TExercise[],
) {
  const rows = sets.filter((s) => s.trainingId === training.id);
  const groups = getTrainingExercises(rows, exercises, false);
  const names = groups.map((group) => group.exercise?.name).filter(Boolean);
  const label = names.slice(0, 2).join(" + ") + (names.length > 2 ? " +" + (names.length - 2) : "");
  const title = [training.name || label || "Training", training.startTime].filter(Boolean).join(" · ");
  const details: string[] = [];
  if (training.name && label) details.push(label);

  if (groups.length === 1) {
    const [group] = groups;
    if (group.exercise?.metric === "reps_weight") {
      const count = group.sets.length;
      details.push(
        count + (count === 1 ? " set" : " sets"),
        formatSetValues("reps_weight", group.sets[count - 1]),
      );
    } else details.push(group.summary);
  } else if (groups.length) {
    const sessions = groups.reduce(
      (count, group) => count + (group.exercise?.metric === "session" ? group.sets.length : 0),
      0,
    );
    const count = rows.length - sessions;
    if (count) details.push(count + (count === 1 ? " set" : " sets"));
    if (sessions) details.push(sessions + (sessions === 1 ? " session" : " sessions"));
    const weighted = groups.find((group) => group.exercise?.metric === "reps_weight");
    if (weighted) details.push(formatSetValues("reps_weight", weighted.sets.at(-1)!));
  }
  if (training.durationSeconds) details.push(formatDuration(training.durationSeconds) + " total");
  if (training.note) details.push(training.note);
  return { title, detail: details.join(" · ") };
}

export function trainingDestinations(
  trainings: readonly TTraining[],
  sets: readonly TSet[],
  exercises: readonly TExercise[],
) {
  const entries = new Map<string, TSet[]>();
  for (const set of sets) {
    const rows = entries.get(set.trainingId) ?? [];
    rows.push(set);
    entries.set(set.trainingId, rows);
  }
  const summaries = trainings.map((training) => {
    const rows = entries.get(training.id) ?? [];
    const sessions = rows.filter(
      (s) => exercises.find((e) => e.id === s.exerciseId)?.metric === "session",
    ).length;
    const count = rows.length - sessions;
    const amount = count
      ? count + (count === 1 ? " set" : " sets")
      : sessions
        ? sessions + (sessions === 1 ? " session" : " sessions")
        : "";
    return { training, rows, amount, ...trainingDestination(training, rows, exercises) };
  });
  const days = new Map<string, typeof summaries>();
  for (const row of summaries) {
    const day = days.get(row.training.date) ?? [];
    day.push(row);
    days.set(row.training.date, day);
  }

  return summaries.map(({ training, rows, title, detail, amount }) => {
    const day = days.get(training.date)!;
    const identical = day.filter((item) => item.title === title && item.detail === detail);
    let reference = "";
    if (identical.length > 1) {
      let size = 4;
      while (
        size < training.id.length &&
        identical.some(
          ({ training: other }) =>
            other.id !== training.id && other.id.slice(-size) === training.id.slice(-size),
        )
      )
        size++;
      reference = "#" + training.id.slice(-size);
    }

    const uniqueTime =
      training.startTime && day.filter((item) => item.training.startTime === training.startTime).length === 1;
    const label = reference ? title + " · " + reference : title;
    const ambiguous = !reference && day.some((item) =>
      item.training.id !== training.id && item.title === title && item.amount === amount
    );
    const action = uniqueTime
      ? training.startTime + " training"
      : [label, ambiguous ? detail : amount].filter(Boolean).join(" · ");
    return { training, rows, title: label, detail, reference, action };
  });
}

export type TTrainingDayCount = {
  date: string;
  count: number;
};

/**
 * Counts the trainings on each of the seven days from `weekStart`. A training
 * left without entries is kept in history but not counted.
 */
export const getTrainingDayCounts = (
  trainings: readonly TTraining[],
  sets: readonly TSet[],
  weekStart: string,
): TTrainingDayCount[] => {
  const withEntries = new Set(sets.map((set) => set.trainingId));
  return Array.from({ length: 7 }, (_, index) => {
    const date = addDays(weekStart, index);
    const count = trainings.filter(
      (training) => training.date === date && withEntries.has(training.id),
    ).length;
    return { date, count };
  });
};
