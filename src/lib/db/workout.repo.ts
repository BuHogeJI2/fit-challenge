import { getDateKey } from "../dates";
import { db } from "./db";
import { getDataGeneration } from "./data-generation";
import { now, normalizeNote, assertDateKey } from "./record-fields";
import { createId } from "./record-fields";
import { normalizeSetValues, type TSetValues } from "./set-values";
import type { TExercise } from "./db.types";
import { copyRow, emptyDraft, readConfirmed, validDraft } from "../workout/draft";
import type { TDraft } from "../workout/workout.types";
import type { TSet, TTraining } from "./db.types";

export const readWorkout = () =>
  db.transaction("r", db.meta, db.drafts, async () => ({
    draft: (await db.drafts.get("active")) ?? null,
    generation: await getDataGeneration(),
  }));

export const startWorkout = (date: string) =>
  db.transaction("rw", db.drafts, async () => {
    assertDateKey(date);
    const existing = await db.drafts.get("active");
    if (existing) return existing;
    const draft = emptyDraft(date);
    const start = new Date();
    if (date === getDateKey(start)) draft.startTime = start.toTimeString().slice(0, 5);
    await db.drafts.add(draft);
    return draft;
  });

async function checkDraft(draft: TDraft, generation: number) {
  const current = await db.drafts.get("active");
  if (
    generation !== (await getDataGeneration()) ||
    current?.id !== draft.id ||
    current.revision !== draft.revision
  ) {
    throw Error("Workout changed elsewhere. Reload the draft to continue.");
  }
}

export const saveWorkout = (draft: TDraft, generation: number) =>
  db.transaction("rw", db.drafts, db.meta, db.exercises, async () => {
    await checkDraft(draft, generation);
    if (!validDraft(draft, await db.exercises.toArray())) throw Error("Review your entries.");
    const next = { ...draft, revision: draft.revision + 1 };
    await db.drafts.put(next);
    return next;
  });

export const discardWorkout = (draft: TDraft, generation: number) =>
  db.transaction("rw", db.drafts, db.meta, async () => {
    await checkDraft(draft, generation);
    await db.drafts.delete("active");
  });

export const finishWorkout = (draft: TDraft, generation: number) =>
  db.transaction("rw", [db.drafts, db.meta, db.exercises, db.trainings, db.sets], async () => {
    if (generation !== (await getDataGeneration())) throw Error("Data replaced. Reload.");
    const existing = await db.trainings.get(draft.id);
    if (existing && !(await db.drafts.get("active"))) {
      const expected = draft.blocks.flatMap((block) =>
        block.rows.filter((row) => row.completed).map((row) => row.id),
      );
      const rows = await db.sets.where("trainingId").equals(existing.id).primaryKeys();
      const linked = new Set(rows);
      if (expected.length && expected.length === rows.length && expected.every((id) => linked.has(id)))
        return existing;
      throw Error("The finished workout changed. Check history.");
    }
    await checkDraft(draft, generation);
    const saved = await db.drafts.get("active");
    if (!saved || JSON.stringify(saved) !== JSON.stringify(draft)) throw Error("Save changes first.");
    const stamp = now();
    const training: TTraining = {
      id: saved.id,
      date: saved.date,
      ...(saved.startTime && { startTime: saved.startTime }),
      name: normalizeNote(saved.name),
      note: normalizeNote(saved.note),
      createdAt: stamp,
      updatedAt: stamp,
    };
    const sets: TSet[] = [];
    for (const [blockIndex, block] of saved.blocks.entries()) {
      if (!block.rows.some((row) => row.completed)) continue;
      const exercise = await db.exercises.get(block.exerciseId);
      if (!exercise || exercise.archivedAt || exercise.metric !== block.metric) {
        throw Error(block.name + " changed. Restore it or remove the block.");
      }
      if (!exercise.metricLockedAt)
        await db.exercises.update(exercise.id, { metricLockedAt: stamp, updatedAt: stamp });
      for (const [rowIndex, row] of block.rows.entries()) {
        if (!row.completed) continue;
        sets.push({
          id: row.id,
          trainingId: training.id,
          date: training.date,
          exerciseId: exercise.id,
          blockIndex,
          rowIndex,
          ...readConfirmed(block.metric, row),
          note: normalizeNote(row.note),
          createdAt: stamp,
          updatedAt: stamp,
        });
      }
    }
    if (!sets.length) throw Error("Complete at least one set.");
    await db.trainings.add(training);
    await db.sets.bulkAdd(sets);
    await db.drafts.delete("active");
    return training;
  });

export type TDraftTarget = { draft: TDraft; generation: number };

export function appendWorkoutSet(
  target: TDraftTarget,
  exercise: TExercise,
  values: TSetValues,
  date: string,
  note: string,
  operationId: string,
) {
  return db.transaction("rw", db.drafts, db.meta, db.exercises, async () => {
    const { draft, generation } = target;
    await checkDraft(draft, generation);
    const saved = await db.drafts.get("active");
    const current = await db.exercises.get(exercise.id);
    if (!saved || saved.date !== date || !current || current.archivedAt || current.metric !== exercise.metric)
      throw Error("Workout or exercise changed. Reopen this form.");

    const normalized = normalizeSetValues(current.metric, values);
    const time = normalized.seconds ?? normalized.durationSeconds;
    const row = {
      ...copyRow(),
      id: operationId,
      completed: true,
      note,
      reps: normalized.reps?.toString() ?? "",
      load: normalized.weightKg?.toString() ?? "",
      minutes: time ? String(Math.floor(time / 60)) : "",
      seconds: time ? String(time % 60) : "",
    };

    const next = structuredClone(saved);
    const block = [...next.blocks]
      .reverse()
      .find((item) => item.exerciseId === current.id && item.metric === current.metric);
    if (block) block.rows.push(row);
    else
      next.blocks.push({
        id: createId(),
        exerciseId: current.id,
        name: current.name,
        metric: current.metric,
        rows: [row],
      });

    const updated = await saveWorkout(next, generation);
    return { previous: saved, updated, generation };
  });
}

export async function undoWorkoutSet(change: Awaited<ReturnType<typeof appendWorkoutSet>>) {
  const { previous, updated, generation } = change;
  await saveWorkout({ ...previous, revision: updated.revision }, generation);
}
