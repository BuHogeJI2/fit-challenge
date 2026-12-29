import { parseDecimal } from "../../lib/numbers";
import { measure } from "../../lib/nutrition/units";
import { servingText, usualIngredient } from "../../lib/nutrition/serving";
import { Button, Stepper } from "../ui";
import { foodJournalClasses as c } from "./food-journal.styles";
import type { IIngredientProps } from "./food-journal.types";

export function Ingredient({ part, index, candidates, text, update, remove }: IIngredientProps) {
  const product = candidates.find((item) => item.id === part.ref);
  const basis = part.measurement?.basis ?? product?.basis ?? "g";
  const pieces = part.measurement?.unit === "pc";
  const factor = pieces ? part.measurement?.factor : product?.gramsPerUnit;
  const amount = text ?? String(part.measurement?.amount ?? part.grams);
  const label = pieces ? "Pieces" : basis === "ml" ? "Milliliters" : "Grams";

  function change(raw: string, pc = pieces) {
    try {
      const measurement = measure(parseDecimal(raw) ?? 0, pc ? "pc" : basis, basis, factor);
      update({ ref: part.ref, grams: measurement.resolved, measurement }, raw);
    } catch {
      update({ ...part, grams: 0 }, raw);
    }
  }

  return (
    <div className={c.ingredient}>
      <select
        className={c.selector}
        aria-label={"Item " + (index + 1)}
        value={part.ref}
        onChange={(event) => {
          const choice = candidates.find((row) => row.id === event.target.value);
          if (!choice) return;
          const next = usualIngredient(choice);
          update(next, String(next.measurement.amount));
        }}
      >
        {candidates
          .filter((f) => !f.archived || f.id === part.ref)
          .map((f) => (
            <option key={f.id} value={f.id}>
              {f.name} {f.brand}
              {f.archived ? " (archived)" : ""}
            </option>
          ))}
      </select>
      <Stepper
        label={label + " " + (index + 1)}
        unit={pieces ? "pc" : basis}
        precision={3}
        min={0.01}
        value={amount}
        onValue={(value) => change(value)}
      />
      {factor && (
        <div className={c.row}>
          {part.grams > 0 && <span className={c.small}>{servingText(part)}</span>}
          <Button
            variant="outline"
            size="sm"
            disabled={!part.grams}
            onClick={() => change(String(pieces ? part.grams : part.grams / factor), !pieces)}
          >
            Use {pieces ? basis : "pieces"}
          </Button>
        </div>
      )}
      <Button size="sm" variant="quiet" onClick={remove}>
        Remove item
      </Button>
    </div>
  );
}
