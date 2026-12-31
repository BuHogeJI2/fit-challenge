import { Icon } from "./icon";
import { useId } from "react";
import { parseDecimal } from "../../lib/numbers";
import { stepperClasses as c } from "./stepper.styles";
import type { IStepperProps } from "./stepper.types";

export function Stepper({
  label,
  hideLabel,
  approximate,
  adjustments,
  value,
  onValue,
  onCommit,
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
    const text = String(Number(Math.min(max, Math.max(min, next)).toFixed(precision)));
    onValue(text);
    onCommit?.(text);
  };
  return (
    <div className={c.row}>
      <label htmlFor={id} className={hideLabel ? c.hidden : c.label}>
        {label}
      </label>
      <div className={c.control}>
        <button
          type="button"
          className={c.step}
          disabled={disabled || (!!adjustments && !adjustments.decrease)}
          aria-label={`Decrease ${label}`}
          onClick={adjustments?.decrease ?? (() => adjust(-1))}
        >
          <Icon name="Minus" />
        </button>
        {approximate && <span className={c.unit}>≈</span>}
        <input
          id={id}
          className={adjustments ? c.compact : c.input}
          inputMode={precision ? "decimal" : "numeric"}
          value={value}
          placeholder={placeholder}
          autoComplete="off"
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error || hint ? id + "-hint" : undefined}
          onBlur={(e) => {
            if (!e.currentTarget.parentElement?.contains(e.relatedTarget)) onCommit?.(e.currentTarget.value);
          }}
          onKeyDown={(e) => {
            if (onCommit && e.key === "Enter") {
              e.preventDefault();
              e.currentTarget.blur();
            }
          }}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => onValue(event.target.value)}
        />
        <span className={c.unit}>{unit}</span>
        <button
          type="button"
          className={c.step}
          disabled={disabled || (!!adjustments && !adjustments.increase)}
          aria-label={`Increase ${label}`}
          onClick={adjustments?.increase ?? (() => adjust(1))}
        >
          <Icon name="Plus" />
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
