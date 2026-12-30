import { useState } from "react";
import { measure } from "../../lib/nutrition/units";
import { servingText } from "../../lib/nutrition/serving";
import { parseDecimal } from "../../lib/numbers";
import { displayAmount, sumPortions, validGrams } from "../../lib/nutrition/nutrients";
import { sections } from "../../lib/nutrition/entry";
import { Button, Field, Stepper } from "../ui";
import { foodJournalClasses as c } from "./food-journal.styles";
import type { IPortionsProps } from "./food-journal.types";

export function Portions({ onSource, rows, foods, today, save, cancel, busy }: IPortionsProps) {
  const [date, setDate] = useState(rows[0].date);
  const [section, choose] = useState(rows[0].section);
  const [custom, setCustom] = useState(sections.includes(section) ? "" : section);
  const [portions, setPortions] = useState(rows.map((row) => String(row.measurement?.amount ?? row.grams)));
  const [units, setUnits] = useState(rows.map((row) => row.measurement?.unit === "pc"));
  const [omitted, exclude] = useState(new Set<string>());
  const factor = (index: number) => {
    const row = rows[index];
    return row.measurement?.unit === "pc"
      ? row.measurement.factor
      : foods.find((f) => f.id === row.ref)?.gramsPerUnit;
  };
  const chosen = sections.includes(section) ? section : custom.trim();
  const result = rows.map((row, i) => {
    const food = foods.find((item) => item.id === row.ref);
    const raw = parseDecimal(portions[i]);
    const basis = row.measurement?.basis ?? food?.basis ?? "g";
    if (
      row.grams > 0 &&
      raw === (row.measurement?.amount ?? row.grams) &&
      units[i] === (row.measurement?.unit === "pc")
    )
      return { ...row, date, section: chosen };
    try {
      const measurement = measure(raw ?? 0, units[i] ? "pc" : basis, basis, factor(i));
      return { ...row, grams: measurement.resolved, measurement, date, section: chosen };
    } catch {
      return { ...row, grams: 0, date, section: chosen };
    }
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
            value={!section ? "" : sections.includes(section) ? section : "Custom"}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="" disabled>
              Choose meal
            </option>
            {sections.map((name) => (
              <option key={name}>{name}</option>
            ))}
            <option>Custom</option>
          </select>
        </label>
      </div>
      {section && !sections.includes(section) && (
        <Field label="Meal name" value={custom} required onChange={(e) => setCustom(e.target.value)} />
      )}
      {rows.map((row, index) => {
        const food = foods.find((item) => item.id === row.ref);
        const basis = row.measurement?.basis ?? food?.basis ?? "g";
        const conversion = factor(index);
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
                  unit={units[index] ? food?.unit || "pc" : basis}
                  step={units[index] ? 0.5 : 5}
                  onValue={change}
                />
                {units[index] && result[index].grams > 0 && (
                  <p className={c.small}>
                    {servingText(result[index])} · 1 piece = {conversion} {basis}
                  </p>
                )}
                <div className={c.choices}>
                  {[...new Set([row.grams, 100, 150, 200, food?.usual])].map((g) =>
                    g ? (
                      <Button
                        key={g}
                        size="sm"
                        variant="soft"
                        onClick={() => change(String(g / (units[index] && conversion ? conversion : 1)))}
                      >
                        {displayAmount(g, 2)} {basis}
                      </Button>
                    ) : null,
                  )}
                  {conversion && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const amount = parseDecimal(portions[index]);
                        if (amount && amount > 0)
                          change(String(units[index] ? amount * conversion : amount / conversion));
                        setUnits(units.map((flag, i) => (i === index ? !flag : flag)));
                      }}
                    >
                      Use {units[index] ? basis : food?.unit || "pieces"}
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
          {edit ? "Save entry" : chosen ? "Add to " + chosen : "Choose meal"}
        </Button>
        {edit ? (
          <Button variant="quiet" disabled={busy || rows[0].unresolved} onClick={() => onSource(rows[0].ref)}>
            Edit source
          </Button>
        ) : (
          <Button variant="quiet" disabled={busy} onClick={cancel}>
            Change selection
          </Button>
        )}
      </div>
    </form>
  );
}
