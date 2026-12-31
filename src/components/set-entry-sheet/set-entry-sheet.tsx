import { Icon } from "../ui/icon";
import { appendWorkoutSet, readWorkout, undoWorkoutSet } from "../../lib/db/workout.repo";
import { useToast } from "../ui";
import { ExerciseFilters } from "../exercise-filters";
import { filterExercises } from "../../lib/stats/library";
import { Fragment, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { formatDateInContext } from "../../lib/dates";
import { addSet, isRepositoryError, listTrainings, updateSet, type TExercise, type TSet } from "../../lib/db";
import { formatDuration, formatLoadValue, parseDecimal } from "../../lib/numbers";
import { formatSetValues, getEntryNoun, getLatestSet, trainingDestination } from "../../lib/stats";
import { Button, Field, Sheet, Stepper } from "../ui";
import { setEntrySheetClasses } from "./set-entry-sheet.styles";
import type {
  ISetEntryFormProps,
  ISetEntryBodyProps,
  ISetEntrySheetProps,
  TDestination,
  TReadResult,
} from "./set-entry-sheet.types";

const QUICK_PICK_SPREAD = 2;
const DEFAULT_QUICK_PICKS = [5, 10, 15, 20, 25];

const getQuickPicks = (lastReps: number | null) =>
  lastReps === null
    ? DEFAULT_QUICK_PICKS
    : Array.from(
        { length: QUICK_PICK_SPREAD * 2 + 1 },
        (_, index) => lastReps - QUICK_PICK_SPREAD + index,
      ).filter((value) => value > 0);

const parseCount = (text: string) => {
  const trimmed = text.trim();
  return /^\d+$/.test(trimmed) && Number.isSafeInteger(Number(trimmed)) ? Number(trimmed) : null;
};

const parseWholeNumber = (text: string) => {
  const value = parseCount(text);
  return value !== null && value > 0 ? value : null;
};

function SetEntryForm({
  ready,
  operationId: suppliedId,
  chooseActivity,
  exercise,
  set,
  sets,
  todayKey,
  date,
  onDateChange,
  trainings,
  exercises,
  active,
  onDraftSaved,
  target,
  onTargetChange,
  fixedTraining,
  values,
  onSaved,
  onDelete,
}: ISetEntryFormProps) {
  const toast = useToast();
  const [operationId] = useState(() => suppliedId ?? crypto.randomUUID());
  const lastSet = set ?? getLatestSet(sets.filter((item) => item.exerciseId === exercise.id));
  const initial = set ?? values ?? lastSet;
  const isSession = exercise.metric === "session";
  const noun = getEntryNoun(exercise.metric);

  const [repsText, setRepsText] = useState(initial?.reps?.toString() ?? "");
  const [loadText, setLoadText] = useState(
    initial?.weightKg != null ? formatLoadValue(initial.weightKg) : "",
  );
  const [minutesText, setMinutesText] = useState(
    initial?.seconds != null ? String(Math.floor(initial.seconds / 60)) : "",
  );
  const [secondsText, setSecondsText] = useState(
    initial?.seconds != null ? String(initial.seconds % 60).padStart(2, "0") : "",
  );
  const [noteVisible, showNote] = useState(Boolean(set));
  const [note, setNote] = useState(set?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const dayTrainings = trainings.filter((training) => training.date === date);
  const destinations = dayTrainings.map((training) => ({
    training,
    ...trainingDestination(training, sets, exercises),
  }));
  const matching =
    !set && !fixedTraining && !chooseActivity && active?.draft.date === date ? active : undefined;
  const completed = matching?.draft.blocks
    .filter((b) => b.exerciseId === exercise.id)
    .flatMap((b) => b.rows)
    .filter((row) => row.completed).length;
  const resolvedTarget =
    target ??
    (matching && !dayTrainings.length ? matching : undefined) ??
    (!matching && (!dayTrainings.length || isSession || dayTrainings.length === 1)
      ? { newTraining: true as const }
      : undefined);
  const selectedDestination = destinations.find(
    ({ training }) =>
      resolvedTarget && "trainingId" in resolvedTarget && resolvedTarget.trainingId === training.id,
  );
  const [startTime, setStartTime] = useState("");
  const [duration, setDuration] = useState(
    initial?.durationSeconds ? String(Math.round((initial.durationSeconds * 100) / 60) / 100) : "",
  );

  const minutes = parseDecimal(duration);
  const durationSeconds = minutes && Math.round(minutes * 60);
  const readValues = (): TReadResult => {
    if (isSession) {
      if (
        duration.trim() &&
        (!durationSeconds || durationSeconds < 1 || !Number.isSafeInteger(durationSeconds))
      ) {
        return { ok: false, error: "Enter a positive duration." };
      }
      return {
        ok: true,
        values: {
          reps: null,
          weightKg: null,
          seconds: null,
          ...(durationSeconds ? { durationSeconds } : {}),
        },
      };
    }

    if (exercise.metric === "time") {
      const minutes = minutesText.trim() ? parseCount(minutesText) : 0;
      const seconds = secondsText.trim() ? parseCount(secondsText) : 0;
      const total = minutes === null || seconds === null || seconds > 59 ? null : minutes * 60 + seconds;
      if (total === null || total <= 0 || !Number.isSafeInteger(total)) {
        return {
          ok: false,
          error: "Enter the time in minutes and seconds (0 to 59), for example 1 min 45 s.",
        };
      }
      return { ok: true, values: { reps: null, weightKg: null, seconds: total } };
    }

    const reps = parseWholeNumber(repsText);
    if (reps === null) {
      return { ok: false, error: "Enter the reps as a whole number." };
    }

    if (exercise.metric === "reps") {
      return { ok: true, values: { reps, weightKg: null, seconds: null } };
    }

    const weightKg = parseDecimal(loadText);
    if (weightKg === null || weightKg <= 0) {
      return { ok: false, error: "Enter the weight in kg, for example 24." };
    }
    return { ok: true, values: { reps, weightKg, seconds: null } };
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (isSaving || !ready) return;
    if (!date || date > todayKey) {
      setError("Pick today or an earlier date.");
      return;
    }

    const result = readValues();
    if (!result.ok) {
      setError(result.error);
      return;
    }

    if (!resolvedTarget) {
      setError("Choose a training or start a new one.");
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      if ("draft" in resolvedTarget) {
        const undo = await appendWorkoutSet(resolvedTarget, exercise, result.values, date, note, operationId);
        onDraftSaved();
        toast.show({
          message: "Added to active workout.",
          action: {
            label: "Undo",
            onAction: async () => {
              try {
                await undoWorkoutSet(undo);
              } catch {
                toast.show({ message: "Workout changed. Undo is no longer available." });
              }
            },
          },
        });
        return;
      }
      const saved = set
        ? await updateSet(set.id, { date, note, target: resolvedTarget, ...result.values })
        : await addSet({
            operationId,
            exerciseId: exercise.id,
            date,
            note,
            target:
              "newTraining" in resolvedTarget && startTime
                ? { ...resolvedTarget, startTime }
                : resolvedTarget,
            ...result.values,
          });
      onSaved(saved);
    } catch (saveError) {
      setError(
        isRepositoryError(saveError) ||
          (resolvedTarget && "draft" in resolvedTarget && saveError instanceof Error)
          ? saveError.message
          : "Could not save. Nothing was changed.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!set || !onDelete) return;

    setIsSaving(true);
    setError(null);
    try {
      await onDelete(set);
    } catch {
      setError("Could not delete. Nothing was changed.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form className={setEntrySheetClasses.form} onSubmit={handleSubmit} noValidate>
      <div className={setEntrySheetClasses.sentence}>
        {isSession ? <span>{exercise.name}</span> : <span aria-hidden="true">{exercise.name}: </span>}
      </div>
      {isSession ? (
        <Stepper
          label="Duration, optional"
          hint={
            durationSeconds &&
            Number.isSafeInteger(durationSeconds) &&
            durationSeconds > 0 &&
            durationSeconds % 60
              ? formatDuration(durationSeconds) + " (min:sec)"
              : undefined
          }
          min={0.01}
          step={5}
          unit="min"
          precision={2}
          value={duration}
          onValue={setDuration}
        />
      ) : exercise.metric === "time" ? (
        <>
          <Stepper label="Minutes" min={0} value={minutesText} onValue={setMinutesText} />
          <Stepper label="Seconds" min={0} max={59} value={secondsText} onValue={setSecondsText} />
        </>
      ) : (
        <>
          {exercise.metric === "reps_weight" && (
            <Stepper
              label="Weight in kg"
              precision={2}
              step={0.25}
              min={0.01}
              unit="kg"
              value={loadText}
              onValue={setLoadText}
            />
          )}
          <Stepper label="Reps" value={repsText} onValue={setRepsText} />
        </>
      )}

      {exercise.metric === "reps" || exercise.metric === "reps_weight" ? (
        <div className={setEntrySheetClasses.picks} role="group" aria-label="Quick reps">
          {getQuickPicks(lastSet?.reps ?? null).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={repsText === String(value)}
              className={
                repsText === String(value) ? setEntrySheetClasses.pickActive : setEntrySheetClasses.pick
              }
              onClick={() => setRepsText(String(value))}
            >
              {value}
            </button>
          ))}
        </div>
      ) : null}

      {lastSet && !set ? (
        <p className={setEntrySheetClasses.hint}>
          {isSession ? (
            <>Last session: {formatDateInContext(lastSet.date, todayKey)}</>
          ) : (
            <>
              Last set: {formatDateInContext(lastSet.date, todayKey)} ·{" "}
              {formatSetValues(exercise.metric, lastSet)}
            </>
          )}
        </p>
      ) : null}

      <Field
        label="Date"
        type="date"
        value={date}
        max={todayKey}
        required
        disabled={fixedTraining}
        onChange={(event) => {
          setStartTime("");
          onDateChange(event.target.value);
        }}
      />

      <fieldset className={setEntrySheetClasses.trainingPicker}>
        <legend className={setEntrySheetClasses.trainingLabel}>
          {set ? "Move to training" : "Training"}
        </legend>
        {matching || dayTrainings.length ? (
          <div className={setEntrySheetClasses.trainingOptions}>
            {matching && (
              <button
                type="button"
                aria-pressed={!!resolvedTarget && "draft" in resolvedTarget}
                className={setEntrySheetClasses.destination}
                onClick={() => onTargetChange(matching)}
              >
                <Icon name="Check" className={setEntrySheetClasses.selected} />
                Active workout {matching.draft.startTime && "· " + matching.draft.startTime} · {completed}{" "}
                completed
              </button>
            )}
            {destinations.map(({ training, title, detail }) => {
              const matching = destinations.filter(
                (other) => title === other.title && detail === other.detail,
              );
              const ordinal = matching.findIndex((item) => item.training.id === training.id) + 1;
              const isSelected = Boolean(
                resolvedTarget && "trainingId" in resolvedTarget && resolvedTarget.trainingId === training.id,
              );
              return (
                <Fragment key={training.id}>
                  <button
                    type="button"
                    disabled={fixedTraining}
                    aria-label={[title, matching.length > 1 ? ordinal : "", detail]
                      .filter(Boolean)
                      .join(" · ")}
                    aria-pressed={isSelected}
                    className={setEntrySheetClasses.destination}
                    onClick={() => onTargetChange({ trainingId: training.id })}
                  >
                    <Icon name="Check" className={setEntrySheetClasses.selected} />
                    <strong>
                      {title}
                      {matching.length > 1 ? ` · ${ordinal}` : ""}
                    </strong>
                    {detail && <span className={setEntrySheetClasses.destinationDetail}>{detail}</span>}
                  </button>
                  {matching.length > 1 && (
                    <details>
                      <summary className={setEntrySheetClasses.summary}>Session {ordinal} details</summary>
                      {sets
                        .filter((s) => s.trainingId === training.id)
                        .map((s) => {
                          const item = exercises.find((e) => e.id === s.exerciseId);
                          return (
                            <p key={s.id} className={setEntrySheetClasses.hint}>
                              {item?.name} · {item && formatSetValues(item.metric, s)} {s.note}
                            </p>
                          );
                        })}
                    </details>
                  )}
                </Fragment>
              );
            })}
            {!fixedTraining ? (
              <button
                type="button"
                className={setEntrySheetClasses.destination}
                aria-pressed={Boolean(resolvedTarget && "newTraining" in resolvedTarget)}
                onClick={() => onTargetChange({ newTraining: true })}
              >
                <Icon name="Check" className={setEntrySheetClasses.selected} />
                New training
              </button>
            ) : null}
          </div>
        ) : (
          <p className={setEntrySheetClasses.hint}>Starts a new training on this date.</p>
        )}
      </fieldset>
      {!set && resolvedTarget && "newTraining" in resolvedTarget && date !== todayKey && (
        <Field
          label="Start time, optional"
          type="time"
          value={startTime}
          onChange={(event) => setStartTime(event.target.value)}
        />
      )}

      {noteVisible || isSession ? (
        <Field
          label="Note, optional"
          value={note}
          placeholder="How did it feel?"
          maxLength={140}
          onChange={(event) => setNote(event.target.value)}
        />
      ) : (
        <Button variant="quiet" onClick={() => showNote(true)}>
          Add note
        </Button>
      )}

      {error ? (
        <p role="alert" className={setEntrySheetClasses.error}>
          {error}
        </p>
      ) : null}

      <div className={setEntrySheetClasses.actions}>
        <Button type="submit" disabled={isSaving || !ready}>
          {resolvedTarget && "draft" in resolvedTarget
            ? "Add to active workout"
            : selectedDestination && !set && !fixedTraining
              ? "Add to " +
                (selectedDestination.training.startTime
                  ? selectedDestination.training.startTime + " training"
                  : selectedDestination.title)
              : set
                ? "Save"
                : chooseActivity
                  ? "Save activity"
                  : `Log ${noun}`}
        </Button>
        {set && onDelete ? (
          <Button variant="quiet" onClick={handleDelete} disabled={isSaving}>
            Delete {noun}
          </Button>
        ) : null}
      </div>
    </form>
  );
}

function SetEntryBody({
  onClose,
  chooseActivity,
  state,
  exercises,
  sets,
  todayKey,
  trainings,
  onExerciseChange,
  exercise,
  recentExercises,
  onSaved,
  onDelete,
}: ISetEntryBodyProps) {
  const [initialActive, setInitialActive] = useState<import("../../lib/db/workout.repo").TDraftTarget>();
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (loaded) return;
    let live = true;
    readWorkout()
      .then(({ draft, generation }) => {
        if (!live) return;
        if (draft) setInitialActive({ draft, generation });
        setLoaded(true);
      })
      .catch(() => {
        if (live) setLoadError(true);
      });
    return () => {
      live = false;
    };
  }, [loaded]);
  const [query, search] = useState("");
  const [group, filter] = useState("");
  const matches = filterExercises(recentExercises, query, group);
  const pickerRef = useRef<HTMLDivElement>(null);
  const pickerContents = JSON.stringify(matches.map(({ id, name }) => [id, name]));
  useEffect(() => {
    const picker = pickerRef.current;
    if (!picker) return;
    const update = () => {
      picker.dataset.overflowLeft = String(picker.scrollLeft > 1);
      picker.dataset.overflowRight = String(picker.scrollLeft + picker.clientWidth < picker.scrollWidth - 1);
    };
    update();
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(update) : null;
    observer?.observe(picker);
    picker.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      observer?.disconnect();
      picker.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [pickerContents]);
  const editedSet: TSet | null = state?.mode === "edit" ? state.set : null;
  const fixedTrainingId = state?.mode === "new" ? state.trainingId : undefined;
  const fixedTraining = trainings.find((training) => training.id === fixedTrainingId);
  const [date, setDate] = useState(
    editedSet?.date ?? fixedTraining?.date ?? (state?.mode === "new" ? state.date : undefined) ?? todayKey,
  );
  const [target, setTarget] = useState<TDestination | undefined>(
    fixedTrainingId || editedSet ? { trainingId: fixedTrainingId ?? editedSet!.trainingId } : undefined,
  );

  const fixedId = editedSet?.exerciseId ?? (state?.mode === "new" ? state.exerciseId : undefined);

  return (
    <>
      {loadError && <p role="alert">Could not load active workout. Reopen this form.</p>}
      {!fixedId && recentExercises.length > 1 ? (
        <>
          {recentExercises.length > 6 && (
            <ExerciseFilters
              query={query}
              group={group}
              onFilter={(q, g) => {
                search(q);
                filter(g);
              }}
            />
          )}
          {!matches.length && (
            <Button
              variant="quiet"
              onClick={() => {
                search("");
                filter("");
              }}
            >
              Clear filters
            </Button>
          )}
          <div
            ref={pickerRef}
            className={setEntrySheetClasses.exercisePicker}
            role="group"
            aria-label="Exercise"
          >
            {matches.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={item.id === exercise?.id}
                className={
                  item.id === exercise?.id ? setEntrySheetClasses.chipActive : setEntrySheetClasses.chip
                }
                onClick={() => onExerciseChange(item.id)}
              >
                {item.name}
              </button>
            ))}
          </div>
        </>
      ) : null}
      {exercise && (fixedId || matches.some((item) => item.id === exercise.id)) ? (
        <SetEntryForm
          ready={loaded}
          operationId={state?.mode === "new" ? state.operationId : undefined}
          active={initialActive}
          onDraftSaved={onClose}
          chooseActivity={chooseActivity}
          key={`${exercise.id}-${editedSet?.id ?? "new"}`}
          exercise={exercise}
          set={editedSet}
          sets={sets}
          todayKey={todayKey}
          date={date}
          onDateChange={(nextDate) => {
            setDate(nextDate);
            setTarget(editedSet?.date === nextDate ? { trainingId: editedSet.trainingId } : undefined);
          }}
          trainings={trainings}
          exercises={exercises}
          target={target}
          onTargetChange={setTarget}
          fixedTraining={Boolean(fixedTrainingId)}
          values={state?.mode === "new" ? state.values : undefined}
          onSaved={onSaved}
          onDelete={onDelete}
        />
      ) : (
        <p className={setEntrySheetClasses.hint}>
          {matches.length ? "Choose an exercise above." : "No matching exercises."}
        </p>
      )}
    </>
  );
}

export function SetEntrySheet(props: ISetEntrySheetProps) {
  const trainings = useLiveQuery(listTrainings, []);

  const [pickedExerciseId, setPickedExerciseId] = useState<string | null>(null);
  const fixedExerciseId = props.state?.mode === "edit" ? props.state.set.exerciseId : props.state?.exerciseId;
  const recentExercises = props.exercises
    .filter((item) => !item.archivedAt)
    .sort((left, right) => {
      const latest = (item: TExercise) => {
        const last = getLatestSet(props.sets.filter((set) => set.exerciseId === item.id));
        return last ? `${last.date}${last.createdAt}` : item.createdAt;
      };
      return latest(right).localeCompare(latest(left));
    });
  const exercise =
    props.exercises.find((item) => item.id === (fixedExerciseId ?? pickedExerciseId)) ?? recentExercises[0];
  const noun = exercise ? getEntryNoun(exercise.metric) : "set";
  return (
    <Sheet
      open={props.state !== null}
      title={`${props.state?.mode === "edit" ? "Edit" : "Log"} ${noun}`}
      onClose={() => {
        setPickedExerciseId(null);
        props.onClose();
      }}
    >
      {props.chooseActivity && (
        <Button variant="quiet" onClick={props.chooseActivity}>
          Change activity
        </Button>
      )}
      {props.state && trainings ? (
        <SetEntryBody
          {...props}

          trainings={trainings}
          exercise={exercise}
          recentExercises={recentExercises}
          onExerciseChange={setPickedExerciseId}
          onSaved={(saved) => {
            setPickedExerciseId(null);
            props.onSaved(saved);
          }}
        />
      ) : null}
    </Sheet>
  );
}
