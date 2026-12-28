import { useState } from "react";
import { Sheet } from "../ui";
import { WeightEntryForm } from "../weight-entry-form";
import type { IWeightEntrySheetProps } from "./weight-entry-sheet.types";

export function WeightEntrySheet({
  state,
  entries,
  todayKey,
  onClose,
  onSaved,
  onDelete,
}: IWeightEntrySheetProps) {
  const [dirty, setDirty] = useState(false);
  const entry = state?.mode === "edit" ? state.entry : null;

  return (
    <Sheet
      open={state !== null}
      title={entry ? "Edit weigh-in" : "Log weight"}
      dirty={dirty}
      onClose={() => {
        setDirty(false);
        onClose();
      }}
    >
      <WeightEntryForm
        key={entry?.id ?? "new"}
        entry={entry}
        entries={entries}
        todayKey={todayKey}
        submitLabel="Save"
        onDirty={setDirty}
        onSaved={(saved) => {
          setDirty(false);
          onSaved(saved);
        }}
        onDelete={
          entry
            ? async (row, generation) => {
                await onDelete(row, generation);
                setDirty(false);
              }
            : undefined
        }
      />
    </Sheet>
  );
}
