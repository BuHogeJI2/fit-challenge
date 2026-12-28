import { useState } from "react";
import { parseDecimal } from "../../lib/numbers";
import { displayAmount, nutrientKeys, recipeValues } from "../../lib/nutrition/nutrients";
import { Button, Field, Stepper } from "../ui";
import { foodJournalClasses as c } from "./food-journal.styles";
import type { IFoodEditorProps } from "./food-journal.types";

export function FoodEditor({ food, items, save, cancel, busy }: IFoodEditorProps) {
  const [form, setForm] = useState(food);
  const [text, setText] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const meal = food.kind === "meal";
  const recipe = food.kind === "recipe";
  const manual = food.kind === "manual";
  const candidates = items.filter((row) => row.kind !== "meal" && (!recipe || row.kind === "product"));
  const value = (key: string, fallback: number | null) => text[key] ?? fallback?.toString() ?? "";
  const number = (key: string, fallback: number | null) => {
    const amount = value(key, fallback);
    if (!amount.trim()) return null;
    return parseDecimal(amount) ?? NaN;
  };
  const entry = (key: string, label: string, fallback: number | null, unit = "g", min = 0.1) => (
    <Stepper
      key={key}
      label={label}
      unit={unit}
      precision={2}
      step={1}
      min={min}
      value={value(key, fallback)}
      onValue={(amount) => setText({ ...text, [key]: amount })}
    />
  );
  const draft = {
    ...form,
    gramsPerUnit: number("conversion", food.gramsPerUnit),
    usual: number("usual", food.usual),
    yieldGrams: number("yield", food.yieldGrams),
  };
  draft.nutrients = { ...form.nutrients };
  for (const key of nutrientKeys) draft.nutrients[key] = number(key, form.nutrients[key]);
  let issue = "";
  if (recipe) {
    try {
      draft.nutrients = recipeValues(form.ingredients, items, draft.yieldGrams ?? 0);
    } catch (reason) {
      issue = reason instanceof Error ? reason.message : "Check the ingredients.";
    }
  }
  return (
    <form
      noValidate
      className={c.stack}
      onSubmit={(event) => {
        event.preventDefault();
        if (issue) {
          setError(issue);
          return;
        }
        if (!recipe && !meal && Object.values(draft.nutrients).every((n) => n === null)) {
          setError("Enter at least one nutrient. Leave unknown values blank.");
          return;
        }
        void save(draft);
      }}
    >
      <Field
        label="Name"
        value={form.name}
        required
        onChange={(event) => setForm({ ...form, name: event.target.value })}
      />
      {food.kind === "product" && (
        <Field
          label="Brand, optional"
          value={form.brand}
          onChange={(event) => setForm({ ...form, brand: event.target.value })}
        />
      )}
      {(meal || recipe) && (
        <>
          <h3 className={c.title}>{meal ? "Usual items" : "Ingredients"}</h3>
          {form.ingredients.map((part, index) => {
            const change = (ref: string, grams: number) =>
              setForm({
                ...form,
                ingredients: form.ingredients.map((item, i) => (index === i ? { ref, grams } : item)),
              });
            return (
              <div key={index} className={c.ingredient}>
                <select
                  className={c.selector}
                  aria-label={"Item " + (index + 1)}
                  value={part.ref}
                  onChange={(event) => {
                    const choice = candidates.find((row) => row.id === event.target.value);
                    change(event.target.value, choice?.usual ?? part.grams);
                    setText({ ...text, [index]: String(choice?.usual ?? part.grams) });
                  }}
                >
                  <option value="">Select food</option>
                  {candidates
                    .filter((f) => !f.archived || f.id === part.ref)
                    .map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} {f.brand}
                      </option>
                    ))}
                </select>
                <Stepper
                  label={"Grams " + (index + 1)}
                  unit="g"
                  precision={2}
                  value={value(String(index), part.grams)}
                  onValue={(grams) => {
                    setText({ ...text, [index]: grams });
                    change(part.ref, parseDecimal(grams) ?? 0);
                  }}
                />
                <Button
                  size="sm"
                  variant="quiet"
                  onClick={() => {
                    setForm({ ...form, ingredients: form.ingredients.filter((_, i) => i !== index) });
                    const next = { ...text };
                    for (let i = index; i < form.ingredients.length; i++) {
                      if (text[i + 1] !== undefined) next[i] = text[i + 1];
                      else delete next[i];
                    }
                    setText(next);
                  }}
                >
                  Remove item
                </Button>
              </div>
            );
          })}
          <Button
            variant="outline"
            disabled={!candidates.some((f) => !f.archived)}
            onClick={() => {
              const item = candidates.find((f) => !f.archived);
              if (item)
                setForm({
                  ...form,
                  ingredients: [...form.ingredients, { ref: item.id, grams: item.usual ?? 100 }],
                });
            }}
          >
            + Add {meal ? "item" : "ingredient"}
          </Button>
          {!candidates.some((f) => !f.archived) && <p>Add a product first.</p>}
        </>
      )}
      {recipe && (
        <>
          {entry("yield", "Cooked yield", null)}
          <p className={c.small}>
            {issue ||
              "Per 100 g · " +
                nutrientKeys.map((k) => displayAmount(draft.nutrients[k]) + " " + k).join(" · ")}
          </p>
        </>
      )}
      {!recipe && !meal && (
        <>
          <p className={c.title}>{manual ? "Manual recipe" : "Label"} · per 100 g</p>
          <p className={c.small}>Leave unknown values blank. Enter 0 for zero.</p>
          {nutrientKeys.map((k) =>
            entry(
              k,
              { kcal: "Calories", protein: "Protein", carbs: "Carbs", fat: "Fat" }[k],
              food.nutrients[k],
              k === "kcal" ? "kcal" : "g",
              0,
            ),
          )}
        </>
      )}
      {!meal && (
        <>
          {entry("usual", "Usual portion", food.usual)}
          <details>
            <summary className={c.section}>Portion unit, optional</summary>
            <Field
              label="Unit name"
              value={form.unit}
              placeholder="Slice"
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
            />
            {entry("conversion", "Grams per unit", food.gramsPerUnit)}
          </details>
        </>
      )}
      {error && (
        <p role="alert" className={c.error}>
          {error}
        </p>
      )}
      <div className={c.footer}>
        <Button type="submit" disabled={busy}>
          Save {meal ? "meal" : recipe || manual ? "recipe" : "product"}
        </Button>
        <Button variant="quiet" onClick={cancel} disabled={busy}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
