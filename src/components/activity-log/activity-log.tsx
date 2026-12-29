import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { useToday } from "../../lib/dates";
import { listExercises, listSets, createExercise } from "../../lib/db";
import { recentExercises, filterExercises } from "../../lib/stats/library";
import { SetEntrySheet } from "../set-entry-sheet";
import { Button, Field, Sheet, useToast } from "../ui";
import { activityLogClasses as c } from "./activity-log.styles";
import type { IActivityLogProps } from "./activity-log.types";

export function ActivityLog({ close, seconds, afterSave, operationId }: IActivityLogProps) {
  const today = useToday();
  const exercises = useLiveQuery(listExercises, []);
  const sets = useLiveQuery(listSets, []);
  const [picked, pick] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const toast = useToast();
  if (!exercises || !sets) return null;
  const items = exercises.filter((item) => item.metric === "session" && !item.archivedAt);
  const previous = recentExercises(
    items.map((e) => ({ ...e, pinned: false })),
    sets,
  )[0];
  const exercise = items.find(
    (row) =>
      row.id ===
      (picked ?? (seconds ? items.find((row) => row.name.toLowerCase() === "boxing") : previous)?.id),
  );
  const create = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const row = await createExercise({ name, metric: "session", group: "Activity/Cardio" });
      pick(row.id);
    } catch {
      setError("Could not create activity. Check the name and retry.");
    } finally {
      setBusy(false);
    }
  };
  if (exercise)
    return (
      <SetEntrySheet
        key={exercise.id}
        state={{
          mode: "new",
          operationId,
          exerciseId: exercise.id,
          date: today,
          values: { reps: null, weightKg: null, seconds: null, durationSeconds: seconds },
        }}
        exercises={items}
        sets={sets}
        todayKey={today}
        onClose={close}
        onSaved={() => {
          close();
          afterSave?.();
          toast.show({ message: "Activity saved." });
        }}
        chooseActivity={() => pick("")}
      />
    );
  return (
    <Sheet title="Log activity" open onClose={close}>
      <Field label="Find or create activity" value={name} onChange={(event) => setName(event.target.value)} />
      <div className={c.choices}>
        {filterExercises(items, name, "").map((e) => (
          <Button key={e.id} variant="soft" onClick={() => pick(e.id)}>
            {e.name}
          </Button>
        ))}
        {!items.length &&
          !name &&
          ["Boxing", "Running", "Swimming", "Mobility"].map((example) => (
            <Button key={example} variant="outline" onClick={() => setName(example)}>
              {example}
            </Button>
          ))}
      </div>
      {error && <p role="alert">{error}</p>}
      <Button disabled={!name.trim() || busy} onClick={create}>
        Create activity
      </Button>
    </Sheet>
  );
}
