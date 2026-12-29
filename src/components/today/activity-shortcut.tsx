import { useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { listExercises, addSetWithUndo, undoAddSet, type TSet } from "../../lib/db";
import { recentExercises } from "../../lib/stats/library";
import { Button, useToast } from "../ui";

export function ActivityShortcut({ sets, today }: { sets: TSet[]; today: string }) {
  const exercises = useLiveQuery(listExercises, []);
  const selected = recentExercises(
    (exercises ?? []).filter((f) => !f.archivedAt && f.pinned && f.metric === "session"),
    sets,
  )[0];
  const pending = useRef(false);
  const [busy, wait] = useState(false);
  const toast = useToast();
  if (!selected) return null;

  async function log() {
    if (pending.current) return;
    pending.current = true;
    wait(true);
    try {
      const undo = await addSetWithUndo({
        exerciseId: selected.id,
        target: { newTraining: true },
        date: today,
        reps: null,
        weightKg: null,
        seconds: null,
      });
      toast.show({
        message: selected.name + " logged.",
        action: {
          label: "Undo",
          onAction: async () => {
            if (!(await undoAddSet(undo))) toast.show({ message: "Undo unavailable." });
          },
        },
      });
    } catch {
      toast.show({ message: "Could not log activity. Try again." });
    } finally {
      pending.current = false;
      wait(false);
    }
  }
  return (
    <Button disabled={busy} variant="outline" onClick={() => void log()}>
      + {selected.name}
    </Button>
  );
}
