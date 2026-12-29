import { formatFullDate } from "../../lib/dates";
import { useEffect, useId, useState, useRef } from "react";
import type { FormEvent } from "react";
import { formatDateInContext } from "../../lib/dates";
import { getDataGeneration, isRepositoryError, saveWeightEntry } from "../../lib/db";
import { formatKg, formatWeightValue, parseDecimal } from "../../lib/numbers";
import { Button, Field, Stepper } from "../ui";
import { weightEntryFormClasses } from "./weight-entry-form.styles";
import type { IWeightEntryFormProps } from "./weight-entry-form.types";

export function WeightEntryForm({
  entry,
  entries,
  todayKey,
  lead,
  submitLabel,
  onDirty,
  onSaved,
  onDelete,
}: IWeightEntryFormProps) {
  const [sourceEntry, setSourceEntry] = useState(entry);
  const [original, setOriginal] = useState(entries);
  const [generation, setGeneration] = useState(() => getDataGeneration().catch(() => -1));
  const [replace, setReplace] = useState(false);
  const pending = useRef(false);
  const [initial, setInitial] = useState(
    () => entry ?? entries.find((item) => item.date === todayKey) ?? entries.at(-1),
  );
  const [edited, setEdited] = useState(false);
  const errorId = useId();
  const [date, setDate] = useState(entry?.date ?? todayKey);
  const [weightText, setWeightText] = useState(initial ? formatWeightValue(initial.weightKg) : "");
  const [note, setNote] = useState(entry?.note ?? (initial?.date === todayKey ? initial.note : null) ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const initialDate = sourceEntry?.date ?? todayKey;
  const initialNote = initial?.date === initialDate ? (initial.note ?? "") : "";
  const changed =
    weightText !== (initial ? formatWeightValue(initial.weightKg) : "") ||
    date !== initialDate ||
    note !== initialNote;
  useEffect(() => onDirty?.(changed), [changed, onDirty]);
  const occupant = original.find((item) => item.date === date && item.id !== entry?.id);
  const needsConfirmation = occupant && (entry || date !== todayKey || initial?.id !== occupant.id);
  const placeholder = entries.length ? formatWeightValue(entries[entries.length - 1].weightKg) : "00.0";

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!date || date > todayKey) {
      setError("Pick today or an earlier date.");
      return;
    }

    if (needsConfirmation && !replace) {
      setError("Confirm replacement first.");
      return;
    }
    const weightKg = parseDecimal(weightText);
    if (weightKg === null || weightKg <= 0) {
      setError("Enter your weight, for example 83.4.");
      return;
    }

    if (pending.current) return;
    pending.current = true;
    setIsSaving(true);
    setError(null);

    try {
      const source = sourceEntry ?? occupant;
      const saved = await saveWeightEntry({ date, weightKg, note }, source?.id, {
        source: source ?? null,
        destination: occupant ?? (sourceEntry?.date === date ? sourceEntry : null),
        generation: await generation,
      });
      onSaved(saved);
    } catch (saveError) {
      setError(isRepositoryError(saveError) ? saveError.message : "Could not save. Nothing was changed.");
    } finally {
      pending.current = false;
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!onDelete || !sourceEntry || pending.current) return;
    pending.current = true;

    setIsSaving(true);
    setError(null);

    try {
      await onDelete(sourceEntry, await generation);
    } catch (reason) {
      setError(isRepositoryError(reason) ? reason.message : "Could not delete. Nothing was changed.");
    } finally {
      pending.current = false;
      setIsSaving(false);
    }
  };

  return (
    <form className={weightEntryFormClasses.form} onSubmit={handleSubmit} noValidate>
      {lead && <strong>{lead}</strong>}
      <Stepper
        label="Weight in kg"
        value={weightText}
        placeholder={placeholder}
        precision={1}
        step={0.1}
        unit="kg"
        onValue={(value) => {
          setWeightText(value);
          setEdited(true);
        }}
      />

      <Field
        label="Date"
        type="date"
        value={date}
        max={todayKey}
        required
        onChange={(event) => {
          const key = event.target.value;
          const next = original.find((item) => item.date === key);
          if (!entry && !edited) {
            setWeightText(next ? formatWeightValue(next.weightKg) : "");
            setNote(next?.note ?? "");
          }
          setDate(key);
          setReplace(false);
        }}
        hint={
          occupant
            ? `Replaces the entry for ${formatDateInContext(occupant.date, todayKey)} (${formatKg(occupant.weightKg)}).`
            : "One entry per day."
        }
      />

      <Field
        label="Note, optional"
        value={note}
        placeholder="Before breakfast"
        maxLength={140}
        onChange={(event) => {
          setEdited(true);
          setNote(event.target.value);
        }}
      />

      {needsConfirmation && (
        <label>
          <input type="checkbox" checked={replace} onChange={(event) => setReplace(event.target.checked)} />{" "}
          Replace the saved value and note for {formatFullDate(date)}
        </label>
      )}
      {error && error.includes("Reload") && (
        <Button
          variant="outline"
          onClick={() => {
            const current = entry && entries.find((item) => item.id === entry.id);
            if (entry && !current) {
              setError("This entry was deleted. Close and log a new weight.");
              return;
            }
            setSourceEntry(current ?? null);
            setOriginal(entries);
            setGeneration(getDataGeneration().catch(() => -1));
            setReplace(false);
            setError(null);
            const row = current ?? entries.find((item) => item.date === date);
            setInitial(row);
            setDate(row?.date ?? date);
            setEdited(false);
            setWeightText(row ? formatWeightValue(row.weightKg) : "");
            setNote(row?.note ?? "");
          }}
        >
          Reload entry
        </Button>
      )}
      {error ? (
        <p id={errorId} role="alert" className={weightEntryFormClasses.error}>
          {error}
        </p>
      ) : null}

      <div className={weightEntryFormClasses.actions}>
        <Button type="submit" disabled={isSaving || Boolean(needsConfirmation && !replace)}>
          {submitLabel}
        </Button>
        {onDelete ? (
          <Button variant="quiet" onClick={handleDelete} disabled={isSaving}>
            Delete entry
          </Button>
        ) : null}
      </div>
    </form>
  );
}
