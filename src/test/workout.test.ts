import { beforeEach, expect, it } from "vitest";
import { createExercise, db, getDataGeneration, archiveExercise, unarchiveExercise } from "../lib/db";
import {
  appendWorkoutSet,
  undoWorkoutSet,
  startWorkout,
  readWorkout,
  finishWorkout,
  saveWorkout,
  discardWorkout,
} from "../lib/db/workout.repo";
import { copyRow } from "../lib/workout/draft";
import { restoreBackup, exportData, parseBackup, serializeBackup, wipeAllData } from "../lib/backup";
import { resetDatabase } from "./db-test-utils";
import { getTrainingExercises } from "../lib/stats";

beforeEach(resetDatabase);
const day = "2026-12-27";
const prepare = async () => {
  const draft = await startWorkout(day);
  const items = await Promise.all(
    (["time", "reps", "reps_weight", "session"] as const).map((metric) =>
      createExercise({ name: metric, metric }),
    ),
  );
  for (const e of [...items, items[0]]) {
    const row = {
      ...copyRow(),
      completed: true,
      reps: "8",
      load: "72,55",
      minutes: "1",
      seconds: "20",
      note: "Last",
    };
    draft.blocks.push({
      id: crypto.randomUUID(),
      exerciseId: e.id,
      metric: e.metric,
      name: e.name,
      rows: [row, { ...copyRow(), load: "2," }],
    });
  }
  return saveWorkout(draft, await getDataGeneration());
};

it("keeps raw values through restore, rejects stale saves and commits rows once in block order", async () => {
  const saved = await prepare();
  expect(await startWorkout(day)).toEqual(saved);
  const file = parseBackup(serializeBackup(await exportData()));
  if (!file.ok) throw Error(file.errors.join());
  const old = await getDataGeneration();
  await restoreBackup(file.data);
  await expect(saveWorkout(saved, old)).rejects.toThrow();
  const { draft, generation } = await readWorkout();
  expect(draft).toEqual(saved);
  const fresh = await saveWorkout({ ...saved, name: "Evening" }, generation);
  await expect(saveWorkout(saved, generation)).rejects.toThrow();
  const [a, b] = await Promise.all([finishWorkout(fresh, generation), finishWorkout(fresh, generation)]);
  expect(a.id).toBe(b.id);
  expect(await db.trainings.count()).toBe(1);
  const sets = await db.sets.toArray();
  expect(sets).toHaveLength(5);
  const exercises = await db.exercises.toArray();
  expect(exercises.every((e) => e.metricLockedAt)).toBe(true);
  const groups = getTrainingExercises(sets, exercises);
  expect(groups.map((group) => group.exercise?.metric)).toEqual([
    "time",
    "reps",
    "reps_weight",
    "session",
    "time",
  ]);
  expect(groups[2].sets[0]).toMatchObject({ weightKg: 72.55, reps: 8, note: "Last" });
  expect((await readWorkout()).draft).toBeNull();
  const final = await exportData();
  const parsed = parseBackup(serializeBackup(final));
  expect(parsed).toMatchObject({ ok: true, data: final.data });
});

it("retains a draft when a later block fails and invalidates autosave on wipe", async () => {
  const draft = await prepare();
  const generation = await getDataGeneration();
  const id = draft.blocks[1].exerciseId;
  await archiveExercise(id);
  await expect(finishWorkout(draft, generation)).rejects.toThrow();
  expect(await db.sets.count()).toBe(0);
  expect(await db.trainings.count()).toBe(0);
  expect((await readWorkout()).draft).toEqual(draft);
  await unarchiveExercise(id);
  await wipeAllData();
  await startWorkout(day);
  await expect(discardWorkout(draft, generation)).rejects.toThrow();
  await expect(finishWorkout(draft, generation)).rejects.toThrow();
});

it("appends only to the last matching block and guards undo and stale targets", async () => {
  const draft = await prepare();
  const generation = await getDataGeneration();
  const exercise = (await db.exercises.get(draft.blocks[0].exerciseId))!;
  const append = () =>
    appendWorkoutSet(
      { draft, generation },
      exercise,
      { seconds: 75, reps: null, weightKg: null },
      day,
      "fourth",
      "extra",
    );
  const change = await append();
  expect(change.updated.blocks.at(-1)?.rows.at(-1)).toMatchObject({
    id: "extra",
    minutes: "1",
    seconds: "15",
    completed: true,
  });
  expect(change.updated.blocks[0]).toEqual(draft.blocks[0]);
  expect(await db.trainings.count()).toBe(0);
  await expect(append()).rejects.toThrow();
  await undoWorkoutSet(change);
  expect((await readWorkout()).draft?.blocks).toEqual(draft.blocks);
  await expect(undoWorkoutSet(change)).rejects.toThrow();
  await discardWorkout((await readWorkout()).draft!, generation);
  await expect(append()).rejects.toThrow();
});

it("keeps an explicit local start through finish and restore without deriving it from creation", async () => {
  const draft = await prepare();
  const generation = await getDataGeneration();
  await expect(saveWorkout({...draft,startTime:"24:01"},generation)).rejects.toThrow();
  const saved = await saveWorkout({...draft,startTime:"18:10"}, generation);
  expect((await finishWorkout(saved,generation)).startTime).toBe("18:10");
  const file = await exportData();
  const parsed = parseBackup(serializeBackup(file));
  if (!parsed.ok) throw Error(parsed.errors.join());
  await restoreBackup(parsed.data);
  expect((await db.trainings.get(saved.id))?.startTime).toBe("18:10");
  file.data.trainings[0].startTime="12:70";
  expect(parseBackup(serializeBackup(file)).ok).toBe(false);
});
