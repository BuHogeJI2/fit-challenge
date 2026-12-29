import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { assignExerciseGroup, getDataGeneration, type TExercise } from "../../lib/db";
import { exerciseGroups } from "../../lib/stats/library";
import { Button, useToast } from "../ui";
import { exercisesScreenClasses as c } from "./exercises-screen.styles";

export function BulkGroups({ items }: { items: TExercise[] }) {
  const [chosen, setChosen] = useState<TExercise[]>([]);
  const [group, select] = useState("");
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const generation = useLiveQuery(getDataGeneration, []);
  const toast = useToast();
  const hidden = chosen.filter((f) => !items.some((item) => item.id === f.id));
  async function save() {
    if (busy || generation === undefined) return;
    wait(true);
    try {
      await assignExerciseGroup(chosen, group, generation);
      toast.show({ message: "Updated " + chosen.length + " exercises." });
      setChosen([]);
      fail("");
    } catch {
      fail("Could not update this selection. Check for changes and try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className={c.bulk}>
      <p>{chosen.length} selected</p>
      {hidden.length > 0 && (
        <p className={c.last}>Outside filter · {hidden.map((item) => item.name).join(", ")}</p>
      )}
      <select
        className={c.select}
        aria-label="Assign group"
        value={group}
        onChange={(event) => select(event.target.value)}
      >
        <option value="">Unclassified</option>
        {exerciseGroups.map((g) => (
          <option key={g}>{g}</option>
        ))}
      </select>
      {error && <p role="alert">{error}</p>}
      <Button disabled={!chosen.length || busy} onClick={() => void save()}>
        Apply to {chosen.length}
      </Button>
      {items.map((item) => (
        <label key={item.id} className={c.trainingLink}>
          <input
            type="checkbox"
            checked={chosen.some((f) => f.id === item.id)}
            disabled={busy}
            onChange={(e) =>
              setChosen(e.target.checked ? [...chosen, item] : chosen.filter((f) => f.id !== item.id))
            }
          />
          <span className={c.trainingName}>{item.name}</span>
          <span className={c.last}>{item.group}</span>
        </label>
      ))}
    </div>
  );
}
