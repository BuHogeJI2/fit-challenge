import { useState } from "react";
import { applyPortion, portionValue } from "../../lib/nutrition/portion-value";
import { servingText, usualIngredient } from "../../lib/nutrition/serving";
import { PortionControl } from "./portion-control";
import { displayAmount, sumPortions, validGrams } from "../../lib/nutrition/nutrients";
import { sections } from "../../lib/nutrition/entry";
import { Icon } from "../ui/icon";
import { Button, Field } from "../ui";
import { foodJournalClasses as c } from "./food-journal.styles";
import type { IPortionsProps } from "./food-journal.types";

export function Portions({ session, rows, foods, today, save, cancel, busy }: IPortionsProps) {
  const [localDate, setDate] = useState(rows[0].date);
  const [localSection, choose] = useState(rows[0].section);
  const [localCustom, setCustom] = useState(sections.includes(localSection) ? "" : localSection);
  const date = session?.draft.date ?? localDate;
  const section = session?.draft.section ?? localSection;
  const custom = session?.draft.custom ?? localCustom;
  const [localValues, setPortions] = useState(() =>
    rows.map((row) =>
      portionValue(
        row,
        foods.find((f) => f.id === row.ref),
      ),
    ),
  );
  const portions = session ? [session.draft.value] : localValues;
  const [omitted, exclude] = useState(new Set<string>());
  const chosen = sections.includes(section) ? section : custom.trim();
  const result = rows.map((row, i) => {
    try {
      return { ...applyPortion(row, portions[i]), date, section: chosen };
    } catch {
      return { ...row, grams: 0, date, section: chosen };
    }
  });
  const selected = result.filter((row) => !omitted.has(row.id));
  const valid =
    !session?.blocked &&
    !!date &&
    date <= today &&
    selected.length > 0 &&
    selected.every((row) => validGrams(row.grams));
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
      <fieldset disabled={busy} className={c.destination}>
        <Field
          label="Date"
          type="date"
          value={date}
          max={today}
          required
          onChange={(e) => (session ? session.change({ date: e.target.value }) : setDate(e.target.value))}
        />
        <label className={c.mealLabel}>
          Meal
          <select
            className={c.mealSelect}
            value={!section ? "" : sections.includes(section) ? section : "Custom"}
            onChange={(e) => (session ? session.change({ section: e.target.value }) : choose(e.target.value))}
          >
            <option value="" disabled>
              Choose meal
            </option>
            {sections.map((name) => (
              <option key={name}>{name}</option>
            ))}
            <option>Custom</option>
          </select>
          <Icon name="Down" className={c.mealArrow} />
        </label>
      </fieldset>
      {section && !sections.includes(section) && (
        <Field
          label="Meal name"
          value={custom}
          required
          onChange={(e) => (session ? session.change({ custom: e.target.value }) : setCustom(e.target.value))}
        />
      )}
      {rows.map((row, index) => {
        const food = foods.find((item) => item.id === row.ref);
        const value = portions[index];
        return (
          <div key={row.id} className={c.stack}>
            <div className={c.row}>
              <strong className={c.title}>{row.name}</strong>
              {session && (
                <Button
                  variant="quiet"
                  disabled={busy || row.unresolved || !food || session.deleted}
                  onClick={session.onSource}
                >
                  Edit source
                </Button>
              )}
              {!edit && food?.usual && (
                <span className={c.small}>Usual · {servingText(usualIngredient(food))}</span>
              )}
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
                <span className={c.small}>
                  {displayAmount(row.snapshot.kcal)} kcal per 100 {value.basis}
                </span>
                <PortionControl
                  value={value}
                  usual={food?.usual}
                  disabled={busy}
                  change={(next) =>
                    session
                      ? session.change({ value: next })
                      : setPortions(portions.map((v, i) => (i === index ? next : v)))
                  }
                />
                {edit && value.resolved !== row.grams && (
                  <span className={c.equivalent}>Was {servingText(row)} · Unsaved portion</span>
                )}
              </>
            )}
          </div>
        );
      })}
      {values && (
        <div className={c.panel}>
          <div className={c.row}>
            <strong className={c.metric}>{displayAmount(values.kcal)} kcal</strong>
            <strong className={c.section}>{displayAmount(values.protein)} g protein</strong>
          </div>
          <span>
            {displayAmount(values.carbs)} g carbs · {displayAmount(values.fat)} g fat
          </span>
          {Object.values(values).includes(null) && <span className={c.small}>— missing nutrients</span>}
        </div>
      )}
      <div className={c.footer}>
        <Button disabled={!valid || !chosen || busy || date > today} type="submit">
          {session?.deleted
            ? "Save as new entry"
            : edit
              ? "Save entry"
              : chosen
                ? "Add to " + chosen
                : "Choose meal"}
        </Button>
        {edit ? (
          <Button variant="quiet" disabled={busy} onClick={cancel}>
            Cancel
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
