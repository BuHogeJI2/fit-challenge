import { Loading } from "../ui/loading";
import { Icon } from "../ui/icon";
import { formatFullDate } from "../../lib/dates";
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Link } from "wouter";
import { navigateApp, useAppSearch, useUnsavedChanges } from "../../lib/navigation";
import { useToday } from "../../lib/dates";
import { listExercises, listSets } from "../../lib/db";
import { createId } from "../../lib/db/record-fields";
import { readWorkout, startWorkout, finishWorkout, discardWorkout } from "../../lib/db/workout.repo";
import { copyRow, previousRows } from "../../lib/workout/draft";
import { useDraft } from "../../lib/workout/use-draft";
import { filterExercises, recentExercises } from "../../lib/stats/library";
import { formatDuration } from "../../lib/numbers";
import { formatSetValues } from "../../lib/stats";
import { ExerciseFilters } from "../exercise-filters";
import { Button, Field, Sheet, useToast } from "../ui";
import { WorkoutRow } from "./workout-row";
import { workoutClasses as c } from "./workout.styles";
import type { IWorkoutEditorProps } from "./workout.types";

export function WorkoutAction() {
  const today = useToday();
  const draft = useLiveQuery(async () => await readWorkout(), [])?.draft;
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const start = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await startWorkout(today);
      navigateApp("/workout", { replace: Boolean(history.state?.journal) });
    } catch {
      toast.show({ message: "Could not start. Try again." });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button disabled={busy} onClick={start}>
      {draft ? "Resume workout · " + (draft.name || formatFullDate(draft.date)) : "Start workout"}
    </Button>
  );
}

export function Workout() {
  const current = useLiveQuery(readWorkout, []);
  const exercises = useLiveQuery(listExercises, []);
  const sets = useLiveQuery(listSets, []);
  if (!current || !exercises || !sets) return <Loading label="workout" />;
  if (!current.draft)
    return (
      <div className={c.stack}>
        <h1>Workout</h1>
        <WorkoutAction />
      </div>
    );
  return (
    <WorkoutEditor
      key={current.draft.id}
      initial={current.draft}
      generation={current.generation}
      exercises={exercises}
      sets={sets}
      revision={current.draft.revision}
    />
  );
}

function WorkoutEditor({ initial, generation, exercises, sets, revision }: IWorkoutEditorProps) {
  const { draft, update, failure, pending, retry, flush } = useDraft(initial, generation);
  const today = useToday();
  const [error, setError] = useState("");
  const [query, search] = useState("");
  const [group, filter] = useState("");
  const [saving, setSaving] = useState(false);
  const [collapsed, fold] = useState<string[]>([]);
  const [review, setReview] = useState(false);
  const params = new URLSearchParams(useAppSearch());
  const picker = params.get("picker") === "1";
  const choices = filterExercises(exercises, query, group);
  const recent = recentExercises(choices, sets);
  const rows = draft.blocks.flatMap((block) => block.rows);
  const done = rows.filter((row) => row.completed).length;
  const dirtyElsewhere = !pending && revision > draft.revision && !saving;
  const close = () => (history.state?.picker ? history.back() : navigateApp("/workout", { replace: true }));
  useUnsavedChanges(pending || !!failure, "Leave workout? Unsaved changes may be lost.");

  const finish = async (discard = false) => {
    if (saving || pending) return;
    if (discard && !window.confirm("Discard your workout and all its sets?")) return;
    setSaving(true);
    try {
      const current = await flush();
      if (discard) {
        await discardWorkout(current, generation);
        navigateApp("/exercises", { replace: true });
      } else {
        const saved = await finishWorkout(current, generation);
        navigateApp("/trainings/" + saved.id, { replace: true });
      }
    } catch (reason) {
      setReview(false);
      setError(reason instanceof Error ? reason.message : "Could not save. Try again.");
    } finally {
      setSaving(false);
    }
  };
  return (
    <section className={c.stack} data-workout-pending={pending || failure ? "" : undefined}>
      <div className={c.toolbar}>
        <div>
          <h1 className={c.heading}>Workout</h1>
          <p role="status" className={c.secondary}>
            {failure ? "Unsaved changes" : pending ? "Saving…" : "Saved on this device"}
          </p>
        </div>
        <Button disabled={pending || !done || saving || dirtyElsewhere} onClick={() => setReview(true)}>
          Finish
        </Button>
      </div>
      {(failure || dirtyElsewhere) && (
        <div role="alert" className={c.panel}>
          {failure || "This workout changed in another window."}
          {failure && <Button onClick={retry}>Retry save</Button>}
          <Button variant="outline" onClick={() => location.reload()}>
            Reload draft
          </Button>
        </div>
      )}
      {error && (
        <p role="alert" className={c.error}>
          {error}
        </p>
      )}
      <fieldset disabled={saving || dirtyElsewhere} className={c.stack}>
        <div className={c.meta}>
          <Field
            label="Workout name"
            maxLength={60}
            value={draft.name}
            onChange={(event) => update({ ...draft, name: event.target.value })}
          />
          <Field
            type="date"
            label="Date"
            max={today}
            value={draft.date}
            onChange={(event) => {
              const date = event.target.value;
              if (date && date <= today) {
                const next = { ...draft, date };
                if (date !== draft.date) delete next.startTime;
                update(next);
              }
            }}
          />
          <Field
            label="Start time, optional"
            type="time"
            value={draft.startTime ?? ""}
            onChange={(event) => {
              const next = { ...draft };
              if (event.target.value) next.startTime = event.target.value;
              else delete next.startTime;
              update(next);
            }}
          />
        </div>
        {draft.blocks.map((block, bi) => {
          const exercise = exercises.find((item) => item.id === block.exerciseId);
          const previous = previousRows(sets, block.exerciseId, draft.date);
          const replaceRows = (rows: typeof block.rows) =>
            update({
              ...draft,
              blocks: draft.blocks.map((item, i) => (i === bi ? { ...block, rows } : item)),
            });
          const previousAt = (i: number) => previous[i];
          const complete = block.rows.length > 0 && block.rows.every((r) => r.completed);
          const hidden = complete && collapsed.includes(block.id);
          const timed = block.metric === "time" || block.metric === "session";
          return (
            <section key={block.id} className={c.panel}>
              <div className={c.row}>
                <h2 className={c.title}>{block.name}</h2>
                {complete && (
                  <Button
                    size="sm"
                    variant="quiet"
                    aria-expanded={!hidden}
                    onClick={() =>
                      fold(hidden ? collapsed.filter((id) => id !== block.id) : [...collapsed, block.id])
                    }
                  >
                    {hidden ? "Show " + block.rows.length : "Collapse"}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="quiet"
                  onClick={() => {
                    if (!block.rows.length || confirm("Remove this exercise and its rows?"))
                      update({ ...draft, blocks: draft.blocks.filter((b) => b.id !== block.id) });
                  }}
                >
                  Remove
                </Button>
              </div>
              {!exercise || exercise.archivedAt || exercise.metric !== block.metric ? (
                <p role="alert">
                  Exercise unavailable. Restore the original metric in the library or remove this block.
                </p>
              ) : hidden ? null : (
                <>
                  <div className={c.values} aria-hidden>
                    <span className={c.remove}>Set</span>
                    <span className={c.previous}>Previous</span>
                    {block.metric === "reps_weight" && <span className={c.column}>kg</span>}
                    {timed && (
                      <span className={c.column}>{block.metric === "session" ? "Min (opt.)" : "Min"}</span>
                    )}
                    <span className={c.column}>{timed ? "Sec" : "Reps"}</span>
                    <span className={c.remove}>Done</span>
                  </div>
                  {block.rows.map((row, i) => {
                    const last = previousAt(i);
                    return (
                      <WorkoutRow
                        key={row.id}
                        row={row}
                        metric={block.metric}
                        index={i}
                        previous={
                          last && block.metric === "reps_weight"
                            ? formatSetValues(block.metric, last)
                            : last?.durationSeconds
                              ? formatDuration(last.durationSeconds)
                              : last
                                ? formatSetValues(block.metric, last)
                                : "—"
                        }
                        onChange={(next) =>
                          replaceRows(block.rows.map((item) => (item.id === row.id ? next : item)))
                        }
                        remove={() => replaceRows(block.rows.filter((item) => item.id !== row.id))}
                      />
                    );
                  })}
                  <Button
                    variant="quiet"
                    onClick={() =>
                      replaceRows([
                        ...block.rows,
                        copyRow(block.rows.at(-1) ?? previousAt(block.rows.length)),
                      ])
                    }
                  >
                    + Add set
                  </Button>
                </>
              )}
            </section>
          );
        })}
        <Button
          variant="outline"
          onClick={() => navigateApp("/workout?picker=1", { state: { picker: true } })}
        >
          + Add exercise
        </Button>
        <details>
          <summary className={c.tap}>Workout note</summary>
          <Field
            label="Workout note"
            maxLength={140}
            value={draft.note}
            onChange={(event) => update({ ...draft, note: event.target.value })}
          />
        </details>
      </fieldset>
      <Button variant="quiet" disabled={saving || pending} onClick={() => void finish(true)}>
        Discard workout
      </Button>
      <Sheet title="Add exercise" open={picker} onClose={close}>
        <ExerciseFilters
          query={query}
          group={group}
          onFilter={(q, g) => {
            search(q);
            filter(g);
          }}
        />
        {(!query && !group ? [...new Set([...recent, ...choices])] : choices).map((item) => (
          <button
            key={item.id}
            className={c.item}
            onClick={() => {
              const last = previousRows(sets, item.id, draft.date)[0];
              update({
                ...draft,
                blocks: [
                  ...draft.blocks,
                  {
                    id: createId(),
                    exerciseId: item.id,
                    name: item.name,
                    metric: item.metric,
                    rows: [copyRow(last)],
                  },
                ],
              });
              close();
            }}
          >
            {item.name}
            <span className={c.secondary}>{item.metric.replace("_", " + ")}</span>
          </button>
        ))}
        {!choices.length && (
          <Link href="/exercises?view=library" className={c.item}>
            Open library to create an exercise <Icon name="Right" />
          </Link>
        )}
      </Sheet>
      <Sheet title="Finish workout" open={review} onClose={() => setReview(false)}>
        <p>
          {done} complete · {rows.length - done} incomplete
        </p>
        <Button disabled={saving || pending || !done} onClick={() => void finish()}>
          {rows.length === done ? "Save workout" : "Finish without incomplete sets"}
        </Button>
        <Button variant="outline" onClick={() => setReview(false)}>
          Keep training
        </Button>
      </Sheet>
    </section>
  );
}
