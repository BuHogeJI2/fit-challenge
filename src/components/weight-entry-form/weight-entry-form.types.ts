import type { TWeightEntry } from "../../lib/db";

export interface IWeightEntryFormProps {
  entry: TWeightEntry | null;
  entries: TWeightEntry[];
  todayKey: string;
  lead?: string;
  submitLabel: string;
  onDirty?: (dirty: boolean) => void;
  onSaved: (entry: TWeightEntry) => void;
  onDelete?: (entry: TWeightEntry, generation: number) => Promise<void>;
}
