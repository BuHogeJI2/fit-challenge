import { useState } from "react";
import { parseDecimal } from "../../lib/numbers";
import { displayAmount, sumPortions, validGrams } from "../../lib/nutrition/nutrients";
import { sections } from "../../lib/nutrition/entry";
import { Button, Field, Stepper } from "../ui";
import { foodJournalClasses as c } from "./food-journal.styles";
import type { IPortionsProps } from "./food-journal.types";

export function Portions({ rows, foods, today, save, cancel, busy }: IPortionsProps) {
  const [date, setDate] = useState(rows[0].date);
  const [section, choose] = useState(rows[0].section);
  const [custom, setCustom] = useState(sections.includes(section) ? "" : section);
  const [portions, setPortions] = useState(rows.map((row) => String(row.grams)));
  const [units, setUnits] = useState(rows.map(() => false));
  const [omitted, exclude] = useState(new Set<string>());
  const [confirm, setConfirm] = useState(false);
  const chosen = sections.includes(section) ? section : custom.trim();
  const result = rows.map((row, i) => {
    const food = foods.find((item) => item.id === row.ref);
    const text = portions[i];
    const raw = parseDecimal(text);
    const unit = units[i] ? (food?.gramsPerUnit ?? null) : 1;
    return { ...row, grams: raw !== null && unit !== null ? raw * unit : 0, date, section: chosen };
  });
  const selected = result.filter((row) => !omitted.has(row.id));
  const valid = selected.length > 0 && selected.every((row) => validGrams(row.grams));
  const values = valid ? sumPortions(selected) : null;
  const edit = Boolean(rows[0].revision);
  return (
    <form
      className={c.stack}
      onSubmit={(event) => {
        event.preventDefault();
        if (valid && chosen && !busy) void save(selected);
      }}
    >
      <div className={c.row}>
        <Field
          label="Date"
          type="date"
          value={date}
          max={today}
          required
          onChange={(e) => setDate(e.target.value)}
        />
        <label>
          Meal
          <select
            className={c.selector}
            value={sections.includes(section) ? section : "Custom"}
            onChange={(e) => choose(e.target.value)}
          >
            {sections.map((name) => (
              <option key={name}>{name}</option>
            ))}
            <option>Custom</option>
          </select>
        </label>
      </div>
      {!sections.includes(section) && (
        <Field label="Meal name" value={custom} required onChange={(e) => setCustom(e.target.value)} />
      )}
      {rows.map((row, index) => {
        const food = foods.find((item) => item.id === row.ref);
        const change = (value: string) => setPortions(portions.map((v, i) => (i === index ? value : v)));
        return (
          <div key={row.id} className={c.stack}>
            <div className={c.row}>
              <strong>{row.name}</strong>
              {rows.length > 1 && (
                <label>
                  <input
                    type="checkbox"
                    checked={!omitted.has(row.id)}
                    onChange={() => {
                      const copy = new Set(omitted);
                      if (copy.has(row.id)) copy.delete(row.id);
                      else copy.add(row.id);
                      exclude(copy);
                    }}
                  />{" "}
                  Include
                </label>
              )}
            </div>
            {!omitted.has(row.id) && (
              <>
                <Stepper
                  label="Portion"
                  value={portions[index]}
                  precision={3}
                  min={0.01}
                  unit={units[index] ? food?.unit : "g"}
                  step={units[index] ? 0.5 : 5}
                  onValue={change}
                />
                <div className={c.choices}>
                  {[...new Set([row.grams, 100, 150, 200, food?.usual])].map((g) =>
                    g ? (
                      <Button
                        key={g}
                        size="sm"
                        variant="soft"
                        onClick={() => change(String(g / (units[index] ? food!.gramsPerUnit! : 1)))}
                      >
                        {displayAmount(g, 2)} g
                      </Button>
                    ) : null,
                  )}
                  {food?.gramsPerUnit && !edit && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const amount = parseDecimal(portions[index]);
                        if (amount && amount > 0)
                          change(
                            String(units[index] ? amount * food.gramsPerUnit! : amount / food.gramsPerUnit!),
                          );
                        setUnits(units.map((flag, i) => (i === index ? !flag : flag)));
                      }}
                    >
                      Use {units[index] ? "grams" : food.unit}
                    </Button>
                  )}
                </div>
              </>
            )}
          </div>
        );
      })}
      {values && (
        <div className={c.panel}>
          <strong>{displayAmount(values.kcal)} kcal</strong>
          <span>
            {displayAmount(values.protein)} g protein · {displayAmount(values.carbs)} g carbs ·{" "}
            {displayAmount(values.fat)} g fat
          </span>
          {Object.values(values).includes(null) && <span className={c.small}>— missing nutrients</span>}
        </div>
      )}
      <div className={c.footer}>
        <Button disabled={!valid || !chosen || busy || date > today} type="submit">
          {edit ? "Save changes" : "Save food"}
        </Button>
        <Button
          variant="quiet"
          disabled={busy}
          onClick={() => {
            if (!confirm && edit) setConfirm(true);
            else cancel();
          }}
        >
          {edit ? (confirm ? "Select replacement" : "Replace food…") : "Change selection"}
        </Button>
      </div>
    </form>
  );
}
