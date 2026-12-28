import { useId } from "react";
import { parseDecimal } from "../../lib/numbers";
import { stepperClasses as c } from "./stepper.styles";
import type { IStepperProps } from "./stepper.types";

export function Stepper({
  label,
  value,
  onValue,
  unit,
  hint,
  error,
  placeholder,
  step = 1,
  min = step,
  max = Number.MAX_SAFE_INTEGER,
  precision = 0,
  disabled,
}: IStepperProps) {
  const id = useId();
  const adjust = (direction: number) => {
    const current = parseDecimal(value);
    const next = current === null ? min : current + direction * step;
    onValue(String(Number(Math.min(max, Math.max(min, next)).toFixed(precision))));
  };
  return (
    <div className={c.row}>
      <label htmlFor={id} className={c.label}>
        {label}
      </label>
      <div className={c.control}>
        <button
          type="button"
          className={c.step}
          disabled={disabled}
          aria-label={`Decrease ${label}`}
          onClick={() => adjust(-1)}
        >
          −
        </button>
        <input
          id={id}
          className={c.input}
          inputMode={precision ? "decimal" : "numeric"}
          value={value}
          placeholder={placeholder}
          autoComplete="off"
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error || hint ? id + "-hint" : undefined}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => onValue(event.target.value)}
        />
        <span className={c.unit}>{unit}</span>
        <button
          type="button"
          className={c.step}
          disabled={disabled}
          aria-label={`Increase ${label}`}
          onClick={() => adjust(1)}
        >
          +
        </button>
      </div>
      {error || hint ? (
        <p id={id + "-hint"} className={error ? c.error : c.hint}>
          {error || hint}
        </p>
      ) : null}
    </div>
  );
}
