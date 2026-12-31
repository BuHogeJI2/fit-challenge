import {
  equivalent,
  multiplier,
  quickAmounts,
  setResolved,
  stepPortion,
  typePortion,
  unitNames,
} from "../../lib/nutrition/portion-value";
import { SegmentedControl, Stepper } from "../ui";
import type { IPortionControlProps } from "./food-journal.types";
import { foodJournalClasses as c } from "./food-journal.styles";

export function PortionControl({
  value,
  change,
  usual,
  label = "Portion",
  compact,
  expanded = true,
  disabled,
}: IPortionControlProps) {
  const { basis, factor, unit, resolved, text } = value;
  const pieces = unit === "pc";
  const less = stepPortion(value, -1);
  const more = stepPortion(value, 1);
  const amount = resolved && equivalent(resolved / multiplier(value));
  const other = resolved && factor && equivalent(pieces ? resolved : resolved / factor);
  const options = factor && expanded && (
    <SegmentedControl
      label="Portion unit"
      value={unit}
      options={[
        { value: "pc", label: "Pieces" },
        { value: basis, label: unitNames[basis] },
      ]}
      onChange={(next) => {
        if (!disabled && next !== unit)
          change(resolved ? setResolved(value, resolved, next) : { ...value, unit: next });
      }}
    />
  );
  return (
    <>
      {!compact && options}
      <Stepper
        label={label}
        hideLabel={compact}
        value={text}
        precision={2}
        disabled={disabled}
        unit={pieces ? "pcs" : basis}
        approximate={!!amount && amount.approximate && text === amount.text}
        onValue={(input) => change(typePortion(value, input))}
        adjustments={{
          decrease: less ? () => change(less) : undefined,
          increase: more ? () => change(more) : undefined,
        }}
        error={resolved ? null : "Enter a positive portion."}
      />
      {compact && options}
      {expanded && (
        <>
          {other && (
            <p className={c.equivalent}>
              {other.approximate && "≈ "}
              {other.text} {pieces ? basis : "pcs"} · 1 piece = {factor} {basis}
            </p>
          )}
          <div className={c.row}>
            <strong>Quick amounts</strong>
            <span className={c.small}>{unitNames[unit]}</span>
          </div>
          <div className={c.amounts}>
            {quickAmounts(value, usual).map((grams) => {
              const option = equivalent(grams / multiplier(value));
              return (
                <button
                  key={grams}
                  type="button"
                  className={c.preset}
                  disabled={disabled}
                  aria-pressed={grams === resolved}
                  onClick={() => change(setResolved(value, grams))}
                >
                  {option.approximate && "≈ "}
                  {option.text}
                </button>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
