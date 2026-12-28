import { db } from "./db";
import { getDataGeneration } from "./data-generation";
import { now, normalizeNote, assertDateKey } from "./record-fields";
import { emptyDraft, readConfirmed, validDraft } from "../workout/draft";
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
