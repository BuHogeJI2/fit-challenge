import { useState } from "react";
import { setProteinGoal } from "../../lib/db";
import { parseDecimal } from "../../lib/numbers";
import { Button, Stepper, useToast } from "../ui";
import { foodJournalClasses as c } from "./food-journal.styles";

export function ProteinGoal({ goal }: { goal: number | null }) {
  const [text, change] = useState<string | null>(null);
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const toast = useToast();
  const save = async () => {
    const value = (text ?? "").trim();
    if (value && !(Number(parseDecimal(value)) > 0)) {
      fail("Enter positive grams or leave blank.");
      return;
    }
    wait(true);
    try {
      await setProteinGoal(value ? parseDecimal(value) : null);
      change(null);
      fail("");
      toast.show({ message: "Protein goal saved." });
    } catch {
      fail("Could not save your protein goal.");
    } finally {
      wait(false);
    }
  };
  return (
    <div className={c.goal}>
      <Stepper
        label="Daily protein"
        unit="g"
        precision={1}
        step={5}
        min={0.1}
        value={text ?? goal?.toString() ?? ""}
        hint="Optional. Clear to remove."
        error={error}
        onValue={change}
      />
      <Button size="sm" disabled={busy || text === null} variant="outline" onClick={() => void save()}>
        Save protein goal
      </Button>
    </div>
  );
}
