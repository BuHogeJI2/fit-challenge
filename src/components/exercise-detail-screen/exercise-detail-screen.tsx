import { readWorkout } from "../../lib/db/workout.repo";
import { ExerciseProgress } from "../exercise-progress";
import { useRef, useState } from "react";
import { useSavedEntry } from "../../lib/motion";
import { useLiveQuery } from "dexie-react-hooks";
import { Link } from "wouter";
import { useAppSearch, getAppPath, getReturnPath, useRestoreView } from "../../lib/navigation";
import { formatDateInContext, formatDayHeading, getWeekStart, useToday } from "../../lib/dates";
import {
  addSetWithUndo,
  deleteSet,
  getExercise,
  isRepositoryError,
  listExercises,
  listSets,
  listTrainings,
  restoreSet,
  updateExercise,
  type TExercise,
  type TMetric,
  type TSetUndo,
  type TProgressView,
  type TSet,
  type TSetValues,
  undoAddSet,
} from "../../lib/db";
import { formatDuration, formatLoadValue, formatReps } from "../../lib/numbers";
import {
  describeExerciseProgress,
  describeSessionProgress,
  formatProgressValue,
  formatSetValues,
  getDailyBest,
  getDailyProgress,
  getEntryNoun,
  getExerciseProgress,
  getLatestSet,
  getLoads,
  getProgressBars,
  getProgressLoad,
  trainingDestinations,
  groupSetsByDay,
} from "../../lib/stats";
import { BarChart, LineChart } from "../charts";
import { getRangeAxisLabels } from "../charts/axis-labels";
import { ExerciseFormSheet } from "../exercise-form-sheet";
import { useArchiveToggle } from "../exercise-form-sheet/use-archive-toggle";
import { SetEntrySheet, type TSetSheetState } from "../set-entry-sheet";
import { Button, useToast } from "../ui";
import { exerciseDetailScreenClasses as classes } from "./exercise-detail-screen.styles";
import type { IExerciseDetailScreenProps, ISetChipProps } from "./exercise-detail-screen.types";

const CHART_MIN_SPAN = { reps: 4, reps_weight: 4, time: 30, session: 4 } as const;

const VALUE_UNITS: Record<TMetric, string> = {
  reps: "reps",
  reps_weight: "reps",
  time: "m:ss",
  session: "sessions",
};

const SESSION_VALUES: TSetValues = { reps: null, weightKg: null, seconds: null };

const PROGRESS_VIEW_OPTIONS: { view: TProgressView; label: string }[] = [
  { view: "total", label: "Day total" },
  { view: "best", label: "Best set" },
];

const countOf = (count: number, unit: string) => `${count} ${unit}${count === 1 ? "" : "s"}`;

const formatChip = (exercise: TExercise, set: TSet) => {
  switch (exercise.metric) {
    case "reps":
      return String(set.reps);
    case "reps_weight":
      return formatSetValues(exercise.metric, set);
    case "time":
      return formatDuration(set.seconds ?? 0);
    case "session":
      return "Session";
  }
};

const describeEntry = (exercise: TExercise, set: TSet) =>
  exercise.metric === "session" ? "session" : `set: ${formatSetValues(exercise.metric, set)}`;

function SetChip({ exercise, set, isBest, onEdit }: ISetChipProps) {
  return (
    <button
      type="button"
      className={isBest ? classes.chipBest : classes.chip}
      aria-label={`Edit ${describeEntry(exercise, set)}`}
      onClick={() => onEdit(set)}
    >
      {formatChip(exercise, set)}
    </button>
  );
}

export function ExerciseDetailScreen({ exerciseId }: IExerciseDetailScreenProps) {
  const workout = useLiveQuery(readWorkout, []);
  const repeating = useRef(false);
  const [advanced, setAdvanced] = useState(false);
  const todayKey = useToday();
  const exercise = useLiveQuery(async () => (await getExercise(exerciseId)) ?? null, [exerciseId]);
  const exercises = useLiveQuery(listExercises, []);
  const allSets = useLiveQuery(listSets, []);
  const trainings = useLiveQuery(listTrainings, []);
  const toast = useToast();
  const toggleArchive = useArchiveToggle();
  const [isEditing, setIsEditing] = useState(false);
  const [setSheet, setSetSheet] = useState<TSetSheetState>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [savedEntry, markSaved] = useSavedEntry();
  const returnTo = getReturnPath(useAppSearch(), "/exercises");
  const backLabel = returnTo.startsWith("/progress/")
    ? "Progress"
    : returnTo.startsWith("/exercises?") &&
        new URLSearchParams(returnTo.split("?")[1]).get("view") === "library"
      ? "Library"
      : "Training";
  useRestoreView(getAppPath(), Boolean(exercise !== undefined && exercises && allSets && trainings));

  if (exercise === undefined || !exercises || !allSets || !trainings) {
    return null;
  }

  if (exercise === null) {
    return (
      <section className={classes.screen}>
        <h1 className={classes.title}>Not found</h1>
        <p className={classes.subline}>This exercise does not exist on this device.</p>
        <Link href={returnTo} className={classes.backLink} replace>
          Back to training
        </Link>
      </section>
    );
  }

  const sets = allSets.filter((set) => set.exerciseId === exercise.id);
  const loads = getLoads(sets);
  const loadKg = getProgressLoad(exercise, sets);
  const dailyBest = getDailyBest(exercise.metric, sets, loadKg);
  const daily = getDailyProgress(exercise, sets, loadKg);
  const progress = getExerciseProgress(daily);
  const days = groupSetsByDay(sets);
  const destinations = new Map(
    trainingDestinations(trainings, allSets, exercises).map((item) => [item.training.id, item]),
  );
  const lastSet = getLatestSet(sets);
  const isArchived = Boolean(exercise.archivedAt);
  const isSession = exercise.metric === "session";
  const noun = getEntryNoun(exercise.metric);
  const totalBars = getProgressBars(exercise, daily, todayKey);
  const chartPoints = totalBars?.bars ?? daily;
  const isWeekly = totalBars?.stepDays === 7;
  const selectedKey = selectedDate !== null && isWeekly ? getWeekStart(selectedDate) : selectedDate;
  const selected = chartPoints.find((point) => point.date === selectedKey) ?? chartPoints.at(-1) ?? null;
  const chartPeriod = isWeekly ? "week" : "day";
  const chartValue = isSession ? "sessions" : totalBars ? "total" : "best";
  const chartLabel = `${exercise.name}, ${chartValue} of each ${chartPeriod}, ${countOf(chartPoints.length, chartPeriod)}`;

  const handleDeleteSet = async (set: TSet) => {
    const undo = await deleteSet(set.id);
    setSetSheet(null);
    if (!undo) return;

    toast.show({
      message: `Deleted ${describeEntry(exercise, set)}`,
      action: { label: "Undo", onAction: () => handleUndoDelete(undo) },
    });
  };

  const handleUndoDelete = async (undo: TSetUndo) => {
    try {
      if (!(await restoreSet(undo))) {
        toast.show({ message: "Undo is no longer available." });
      } else markSaved(undo.record.date);
    } catch {
      toast.show({ message: "Could not undo. Nothing was changed." });
    }
  };

  const handleRepeat = async (values: TSetValues, date: string, trainingId?: string) => {
    if (exercise.metric !== "session" && (!workout || workout.draft?.date === date)) {
      setSetSheet({ mode: "new", exerciseId: exercise.id, date, values });
      return;
    }
    if (!trainingId && (trainings ?? []).filter((training) => training.date === date).length > 0) {
      setSetSheet({ mode: "new", exerciseId: exercise.id, date, values });
      return;
    }
    if (repeating.current) return;
    repeating.current = true;
    try {
      const undo = await addSetWithUndo({
        durationSeconds: values.durationSeconds,
        exerciseId: exercise.id,
        date,
        target: trainingId ? { trainingId } : { newTraining: true },
        reps: values.reps,
        weightKg: values.weightKg,
        seconds: values.seconds,
      });
      const dateContext = date === todayKey ? "" : ` · ${formatDateInContext(date, todayKey)}`;
      markSaved(date);
      const targetTraining = trainings.find((training) => training.id === undo.record.trainingId);
      const trainingContext =
        targetTraining && trainings.filter((training) => training.date === date).length > 1
          ? ` · ${destinations.get(targetTraining.id)?.title}`
          : "";
      toast.show({
        message: `Logged ${formatSetValues(exercise.metric, undo.record)}${dateContext}${trainingContext}`,
        action: {
          label: "Undo",
          onAction: async () => {
            try {
              if (!(await undoAddSet(undo))) {
                toast.show({ message: "Undo is no longer available." });
              } else markSaved(date);
            } catch {
              toast.show({ message: "Could not undo. Nothing was changed." });
            }
          },
        },
      });
    } catch (error) {
      toast.show({
        message: isRepositoryError(error) ? error.message : `Could not log the ${noun}. Nothing was changed.`,
      });
    } finally {
      repeating.current = false;
    }
  };

  const handleRestore = async () => {
    try {
      await toggleArchive(exercise);
    } catch {
      toast.show({ message: "Could not restore. Nothing was changed." });
    }
  };

  const handleSelectLoad = async (value: number) => {
    try {
      await updateExercise(exercise.id, { progressWeightKg: value });
      setSelectedDate(null);
    } catch {
      toast.show({ message: "Could not change the weight. Nothing was changed." });
    }
  };

  const handleSelectView = async (progressView: TProgressView) => {
    try {
      await updateExercise(exercise.id, { progressView });
    } catch {
      toast.show({ message: "Could not change the chart. Nothing was changed." });
    }
  };

  const valueUnit = VALUE_UNITS[exercise.metric];
  const formatAxisValue = (value: number) =>
    exercise.metric === "time" ? formatDuration(Math.round(value)) : String(Math.round(value));

  return (
    <section className={classes.screen}>
      <div className={classes.topRow}>
        <Link href={returnTo} className={classes.backLink} replace>
          <svg viewBox="0 0 18 18" aria-hidden="true" className={classes.backIcon}>
            <path d="M11 3.5 5.5 9l5.5 5.5" />
          </svg>
          {backLabel}
        </Link>
        <Button variant="quiet" onClick={() => setIsEditing(true)}>
          Edit
        </Button>
      </div>

      <h1 className={classes.title}>{exercise.name}</h1>
      <p className={classes.subline}>
        {exercise.group && exercise.group + " · "}
        {days.length} training {days.length === 1 ? "day" : "days"} · All time
      </p>
      <ExerciseProgress
        key={exercise.id}
        exercise={exercise}
        sets={sets}
        allSets={allSets}
        exercises={exercises}
        trainings={trainings}
        today={todayKey}
      />
      {sets.length > 0 && (
        <Button variant="quiet" onClick={() => setAdvanced(!advanced)} aria-expanded={advanced}>
          {advanced ? "Close advanced" : "Advanced"}
        </Button>
      )}
      {isArchived ? (
        <div className={classes.notice}>
          <p className={classes.noticeText}>Archived. Its history is kept; restore it to log new {noun}s.</p>
          <Button variant="outline" size="sm" onClick={() => void handleRestore()}>
            Restore
          </Button>
        </div>
      ) : null}

      {!sets.length && <p className={classes.empty}>No {noun}s yet. Log the first one below.</p>}
      {advanced && (
        <section>
          <h2 className={classes.dayTitle}>
            Full history · {exercise.metric === "reps_weight" ? "Reps at selected load" : "Day comparison"}
          </h2>
          <p className={classes.sentence}>
            {isSession
              ? describeSessionProgress(daily, todayKey)
              : describeExerciseProgress({
                  metric: exercise.metric,
                  view: exercise.progressView,
                  progress,
                  loadKg,
                  todayKey,
                })}
          </p>

          {daily.length && !isSession ? (
            <div className={classes.views} role="group" aria-label="Chart value">
              {PROGRESS_VIEW_OPTIONS.map(({ view, label }) => (
                <button
                  key={view}
                  type="button"
                  aria-pressed={view === exercise.progressView}
                  className={view === exercise.progressView ? classes.optionActive : classes.option}
                  onClick={() => void handleSelectView(view)}
                >
                  {label}
                </button>
              ))}
            </div>
          ) : null}

          {exercise.metric === "reps_weight" && loads.length > 5 ? (
            <label>
              Exact load
              <select
                className={classes.option}
                value={loadKg ?? ""}
                onChange={(e) => void handleSelectLoad(Number(e.target.value))}
              >
                {loads.map((value) => (
                  <option key={value} value={value}>
                    {formatLoadValue(value)} kg
                  </option>
                ))}
              </select>
            </label>
          ) : exercise.metric === "reps_weight" && loads.length > 1 ? (
            <div className={classes.loads} role="group" aria-label="Chart weight">
              {loads.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={value === loadKg}
                  className={value === loadKg ? classes.optionActive : classes.option}
                  onClick={() => void handleSelectLoad(value)}
                >
                  {formatLoadValue(value)} kg
                </button>
              ))}
            </div>
          ) : null}

          {daily.length ? (
            <div className={classes.chart}>
              <p className={classes.readout} aria-live="polite">
                {selected
                  ? `${isWeekly ? "Week of " : ""}${formatDateInContext(selected.date, todayKey)} · ${
                      exercise.metric === "reps_weight" && loadKg !== null
                        ? formatLoadValue(loadKg) +
                          " kg " +
                          (exercise.progressView === "best"
                            ? "× " + selected.value
                            : "· " + formatReps(selected.value))
                        : formatProgressValue(exercise.metric, selected.value)
                    }`
                  : null}
              </p>
              {totalBars ? (
                <BarChart
                  bars={totalBars.bars}
                  startKey={totalBars.startKey}
                  endKey={totalBars.endKey}
                  stepDays={totalBars.stepDays}
                  xLabels={getRangeAxisLabels(totalBars.startKey, totalBars.endKey)}
                  selectedDate={selected?.date ?? null}
                  onSelect={setSelectedDate}
                  formatValue={formatAxisValue}
                  unit={valueUnit}
                  minSpan={CHART_MIN_SPAN[exercise.metric]}
                  label={chartLabel}
                />
              ) : (
                <LineChart
                  points={daily}
                  startKey={daily[0].date}
                  endKey={daily[daily.length - 1].date}
                  xLabels={getRangeAxisLabels(daily[0].date, daily[daily.length - 1].date)}
                  selectedDate={selected?.date ?? null}
                  onSelect={setSelectedDate}
                  formatValue={formatAxisValue}
                  unit={valueUnit}
                  minSpan={CHART_MIN_SPAN[exercise.metric]}
                  label={chartLabel}
                />
              )}
            </div>
          ) : (
            <p className={classes.empty}>No {noun}s yet. Log the first one below.</p>
          )}
        </section>
      )}
      {days.length ? (
        <ol className={classes.days} aria-label="History">
          {days.map((day) => {
            const bestValue = dailyBest.find((item) => item.date === day.date)?.value ?? null;
            const dayLastSet = day.sets.at(-1);
            const repeatTraining = dayLastSet && destinations.get(dayLastSet.trainingId);
            const repeatTarget =
              repeatTraining && trainings.filter((training) => training.date === day.date).length > 1
                ? [repeatTraining.title, repeatTraining.detail].filter(Boolean).join(" · ")
                : null;
            return (
              <li
                key={day.date}
                className={classes.day}
                data-saved-row={savedEntry?.id === day.date ? savedEntry.phase : undefined}
              >
                <div className={classes.dayHead}>
                  <h2 className={classes.dayTitle}>{formatDayHeading(day.date, todayKey)}</h2>
                  <span className={classes.daySummary}>
                    {isSession
                      ? countOf(day.sets.length, "session")
                      : `${countOf(day.sets.length, "set")} / ${
                          exercise.metric === "time"
                            ? formatDuration(day.totalSeconds ?? 0)
                            : formatReps(day.totalReps ?? 0)
                        }`}
                  </span>
                </div>
                <div className={classes.chips}>
                  {day.sets.map((set) => (
                    <SetChip
                      key={set.id}
                      exercise={exercise}
                      set={set}
                      isBest={
                        !isSession &&
                        bestValue !== null &&
                        (exercise.metric !== "reps_weight" || set.weightKg === loadKg) &&
                        (exercise.metric === "time" ? set.seconds : set.reps) === bestValue
                      }
                      onEdit={(item) => setSetSheet({ mode: "edit", set: item })}
                    />
                  ))}
                  {dayLastSet && !isArchived ? (
                    <button
                      type="button"
                      className={classes.repeatChip}
                      aria-label={`Repeat ${formatSetValues(exercise.metric, dayLastSet)} for ${formatDayHeading(day.date, todayKey)}${repeatTarget ? ` in ${repeatTarget}` : ""}`}
                      onClick={() => void handleRepeat(dayLastSet, day.date, dayLastSet.trainingId)}
                    >
                      <svg viewBox="0 0 16 16" aria-hidden="true" className={classes.repeatIcon}>
                        <path d="M8 3v10M3 8h10" />
                      </svg>
                      {repeatTarget}
                    </button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      ) : null}

      {!isArchived ? (
        <p className={classes.subline}>
          {workout?.draft?.date === todayKey && !isSession
            ? "Add to the active workout or choose another training."
            : trainings.some((training) => training.date === todayKey)
              ? "Choose an existing training or start a new one."
              : "Your first entry today starts a new training."}
        </p>
      ) : null}

      {!isArchived ? (
        <div className={classes.actions}>
          {isSession ? (
            <Button variant="outline" onClick={() => void handleRepeat(SESSION_VALUES, todayKey)}>
              Log today
            </Button>
          ) : lastSet ? (
            <Button variant="outline" onClick={() => void handleRepeat(lastSet, todayKey)}>
              Repeat {formatChip(exercise, lastSet)}
            </Button>
          ) : null}
          <Button onClick={() => setSetSheet({ mode: "new", exerciseId: exercise.id })}>Log {noun}</Button>
        </div>
      ) : null}

      <ExerciseFormSheet
        open={isEditing}
        exercise={exercise}
        onClose={() => setIsEditing(false)}
        onSaved={() => setIsEditing(false)}
        onArchiveToggle={async (item) => {
          await toggleArchive(item);
          setIsEditing(false);
        }}
      />

      <SetEntrySheet
        state={setSheet}
        exercises={exercises}
        sets={allSets}
        todayKey={todayKey}
        onClose={() => setSetSheet(null)}
        onSaved={(saved) => {
          setSetSheet(null);
          markSaved(saved.date);
          setSelectedDate(saved.date);
        }}
        onDelete={handleDeleteSet}
      />
    </section>
  );
}
