import { getDataGeneration } from "./data-generation";
import { db, DEFAULT_PROGRESS_VIEW } from "./db";
import type { TExercise, TMetric, TPendingUndo, TProgressView } from "./db.types";
import { createId, normalizeLoadKg, now } from "./record-fields";
import { RepositoryError } from "./repository-error";

export const METRICS: readonly TMetric[] = ["reps", "reps_weight", "time", "session"];

export const PROGRESS_VIEWS: readonly TProgressView[] = ["total", "best"];

export const EXERCISE_NAME_MAX_LENGTH = 60;

export type TExerciseInput = {
  group?: string;
  pinned?: boolean;
  name: string;
  metric: TMetric;
};

export type TExerciseUpdate = Partial<TExerciseInput> & {
  progressWeightKg?: number | null;
  progressView?: TProgressView;
};

const normalizeName = (name: string) => {
  const trimmed = name.trim().replace(/\s+/g, " ");

  if (!trimmed) {
    throw new RepositoryError("invalid_input", "Name is required.");
  }

  if (trimmed.length > EXERCISE_NAME_MAX_LENGTH) {
    throw new RepositoryError(
      "invalid_input",
      `Name must be ${EXERCISE_NAME_MAX_LENGTH} characters or fewer.`,
    );
  }

  return trimmed;
};

const assertMetric = (metric: TMetric) => {
  if (!METRICS.includes(metric)) {
    throw new RepositoryError("invalid_input", `Unknown metric: ${metric}`);
  }
};

const assertProgressView = (view: TProgressView) => {
  if (!PROGRESS_VIEWS.includes(view)) {
    throw new RepositoryError("invalid_input", `Unknown progress view: ${view}`);
  }
};

const getExistingExercise = async (id: string) => {
  const exercise = await db.exercises.get(id);
  if (!exercise) {
    throw new RepositoryError("not_found", "This exercise no longer exists.");
  }
  return exercise;
};

export const createExercise = async (input: TExerciseInput) => {
  assertMetric(input.metric);
  if ((input.group?.length ?? 0) > 60) throw new RepositoryError("invalid_input", "Group too long.");

  const timestamp = now();
  const exercise: TExercise = {
    id: createId(),
    name: normalizeName(input.name),
    ...(input.group ? { group: input.group } : {}),
    ...(input.pinned ? { pinned: true } : {}),
    metric: input.metric,
    metricLockedAt: null,
    progressWeightKg: null,
    progressView: DEFAULT_PROGRESS_VIEW,
    archivedAt: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  await db.exercises.add(exercise);
  return exercise;
};

export const updateExercise = (id: string, update: TExerciseUpdate) =>
  db.transaction("rw", db.exercises, db.drafts, async () => {
    const exercise = await getExistingExercise(id);
    if ((update.group?.length ?? 0) > 60) throw new RepositoryError("invalid_input", "Group too long.");
    const metric = update.metric ?? exercise.metric;
    // A session has no best set: the only value of a day is its number of sessions.
    const progressView = metric === "session" ? "total" : (update.progressView ?? exercise.progressView);

    assertMetric(metric);
    assertProgressView(progressView);

    if (
      metric !== exercise.metric &&
      (await db.drafts.get("active"))?.blocks.some((block) => block.exerciseId === id)
    ) {
      throw new RepositoryError("metric_locked", "Finish or discard the workout using this exercise first.");
    }
    if (metric !== exercise.metric && exercise.metricLockedAt) {
      throw new RepositoryError("metric_locked", "The metric cannot change after the first logged set.");
    }

    let progressWeightKg =
      update.progressWeightKg === undefined ? exercise.progressWeightKg : update.progressWeightKg;

    if (metric !== "reps_weight") {
      progressWeightKg = null;
    } else if (progressWeightKg !== null) {
      progressWeightKg = normalizeLoadKg(progressWeightKg);
    }

    const next: TExercise = {
      ...exercise,
      ...(update.group === undefined ? {} : { group: update.group }),
      ...(update.pinned === undefined ? {} : { pinned: update.pinned }),
      name: update.name === undefined ? exercise.name : normalizeName(update.name),
      metric,
      progressWeightKg,
      progressView,
      updatedAt: now(),
    };

    await db.exercises.put(next);
    return next;
  });

const setArchivedAt = (id: string, archivedAt: string | null) =>
  db.transaction("rw", db.exercises, async () => {
    const exercise = await getExistingExercise(id);
    const next: TExercise = { ...exercise, archivedAt, updatedAt: now() };

    await db.exercises.put(next);
    return next;
  });

export const archiveExercise = (id: string) => setArchivedAt(id, now());

/**
 * Archives an exercise and returns what `undoArchiveExercise` needs to take
 * it back while nothing else changed it.
 */
export const archiveExerciseWithUndo = (id: string): Promise<TPendingUndo<TExercise>> =>
  db.transaction("rw", db.exercises, db.meta, async () => ({
    record: await archiveExercise(id),
    generation: await getDataGeneration(),
  }));

/**
 * Restores an archived exercise only if it is still archived from the same
 * moment the undo saw and no restore or wipe happened since. Returns whether
 * it ran.
 */
export const undoArchiveExercise = ({ record, generation }: TPendingUndo<TExercise>) =>
  db.transaction("rw", db.exercises, db.meta, async () => {
    const [currentGeneration, current] = await Promise.all([
      getDataGeneration(),
      db.exercises.get(record.id),
    ]);

    if (currentGeneration !== generation || !current || current.archivedAt !== record.archivedAt) {
      return false;
    }

    await db.exercises.put({ ...current, archivedAt: null, updatedAt: now() });
    return true;
  });

export const unarchiveExercise = (id: string) => setArchivedAt(id, null);

export const getExercise = (id: string) => db.exercises.get(id);

export const listExercises = () => db.exercises.toArray();

function changeSelection(
  selected: TExercise[],
  update: Pick<TExercise, "group" | "pinned">,
  generation: number,
) {
  return db.transaction("rw", db.exercises, db.meta, async () => {
    const ids = selected.map((item) => item.id);
    if (!ids.length || new Set(ids).size !== ids.length || (await getDataGeneration()) !== generation)
      throw Error("Invalid selection.");
    const current = await db.exercises.bulkGet(ids);
    if (
      current.some((row, i) => !row || row.archivedAt || JSON.stringify(row) !== JSON.stringify(selected[i]))
    )
      throw Error("Selection changed.");
    const updatedAt = now();
    await db.exercises.bulkPut(selected.map((row) => ({ ...row, ...update, updatedAt })));
  });
}

export async function assignExerciseGroup(items: TExercise[], group: string, generation: number) {
  if (group.trim().length > 60) throw Error("Group too long.");
  await changeSelection(items, { group: group.trim() }, generation);
}

export function toggleExercisePin(item: TExercise, generation: number) {
  return changeSelection([item], { pinned: !item.pinned }, generation);
}
