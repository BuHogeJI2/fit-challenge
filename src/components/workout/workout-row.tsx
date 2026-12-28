import { useState } from "react";
import { readConfirmed } from "../../lib/workout/draft";
import { parseDecimal } from "../../lib/numbers";
import { Field } from "../ui";
import type { IWorkoutRowProps } from "./workout.types";
import { workoutClasses as c } from "./workout.styles";

export function WorkoutRow({ row, index, metric, previous, onChange, remove }: IWorkoutRowProps) {
  const [error, setError] = useState("");
  const [selected, select] = useState("");
  const number = index + 1;
  const cell = (field: "load" | "reps" | "minutes" | "seconds", unit: string) => {
    const update = (value: string) => {
      setError("");
      onChange({ ...row, completed: false, [field]: value });
    };
    const adjust = (direction: number) => {
      const step = field === "load" ? 0.25 : 1;
      const min = field === "reps" ? 1 : field === "load" ? 0.01 : 0;
      const max = field === "seconds" ? 59 : Number.MAX_SAFE_INTEGER;
      const current = parseDecimal(row[field]) ?? 0;
      update(String(Number(Math.min(max, Math.max(min, current + direction * step)).toFixed(2))));
    };
    return (
      <div className={c.cell}>
        {unit}
        <input
          className={c.input}
          aria-label={unit + " set " + number}
          inputMode={field === "load" ? "decimal" : "numeric"}
          onFocus={(event) => {
            select(field);
            event.currentTarget.select();
          }}
          value={row[field]}
          placeholder="—"
          onChange={(event) => update(event.target.value)}
        />
        {selected === field && (
          <div className={c.adjust}>
            <button
              type="button"
              className={c.tap}
              aria-label={"Decrease " + unit + " set " + number}
              onClick={() => adjust(-1)}
            >
              −
            </button>
            <button
              type="button"
              className={c.tap}
              aria-label={"Increase " + unit + " set " + number}
              onClick={() => adjust(1)}
            >
              +
            </button>
          </div>
        )}
      </div>
    );
  };
  return (
    <div className={c.entry}>
      <div className={c.values}>
        <strong>{number}</strong>
        {metric === "reps_weight" && cell("load", "kg")}
        {metric.startsWith("reps") ? (
          cell("reps", "Reps")
        ) : (
          <>
            {cell("minutes", metric === "session" ? "Min (opt.)" : "Min")}
            {cell("seconds", "Sec")}
          </>
        )}
        <button
          className={c.done}
          aria-pressed={row.completed}
          aria-label={"Done set " + number}
          onClick={() => {
            try {
              if (!row.completed) readConfirmed(metric, row);
              select("");
              onChange({ ...row, completed: !row.completed });
              setError("");
            } catch {
              setError("Check values for set " + number + ".");
            }
          }}
        >
          {row.completed ? "✓ Done" : "Done"}
        </button>
        <button className={c.remove} aria-label={"Remove set " + number} onClick={remove}>
          ×
        </button>
      </div>
      {error && (
        <p role="alert" className={c.error}>
          {error}
        </p>
      )}
      <div className={c.row}>
        <p className={c.secondary}>Previous · {previous}</p>
        <details open={row.note.length > 0 || undefined}>
          <summary className={c.secondary}>Note</summary>
          <Field
            label={"Set " + number + " note"}
            value={row.note}
            maxLength={140}
            onChange={(event) => onChange({ ...row, note: event.target.value, completed: false })}
          />
        </details>
      </div>
    </div>
  );
}
