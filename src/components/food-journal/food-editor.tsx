import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../../lib/db";
import { checkedRecipe, editKind, previewCorrection, type TImpact } from "../../lib/nutrition/corrections";
import { commitCorrection, readFoodState } from "../../lib/db/corrections.repo";
import { Review } from "../food-details/correction";
import { useState } from "react";
import { rankFoods } from "../../lib/nutrition/library";
import { Ingredient } from "./ingredient";
import { usualIngredient } from "../../lib/nutrition/serving";
import { measure } from "../../lib/nutrition/units";
import { parseDecimal } from "../../lib/numbers";
import { displayAmount, nutrientKeys, recipeValues } from "../../lib/nutrition/nutrients";
import { Button, Field, Stepper } from "../ui";
import { foodJournalClasses as c } from "./food-journal.styles";
import type { IFoodEditorProps } from "./food-journal.types";

export function FoodEditor({
  food,
  items,
  save,
  cancel,
  busy,
  generation,
  corrected,
  duplicate,
}: IFoodEditorProps) {
  const [review, show] = useState<TImpact>();
  const [working, wait] = useState(false);
  const [operation] = useState(() => crypto.randomUUID());
  const [form, setForm] = useState(food);
  const [text, setText] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const meal = food.kind === "meal";
  const recipe = form.kind === "recipe";
  const manual = form.kind === "manual";
  const basis = form.basis ?? "g";
  const pieces = form.usualUnit === "pc";
  const existing = food.revision > 0;
  const recorded = useLiveQuery(async () => {
    if (!existing || food.kind !== "recipe") return [];
    const keys = food.ingredients.flatMap((part): [string, number][] =>
      part.sourceVersion ? [[part.ref, part.sourceVersion]] : [],
    );
    const versions = await db.foodVersions.bulkGet(keys);
    return versions.filter((item) => item !== undefined);
  }, [food, existing]);
  const [methodParts, remember] = useState(food.ingredients);
  const candidates = [
    ...rankFoods(items, [], "", recipe ? "Products" : "All").filter((f) => f.kind !== "meal"),
    ...items.filter((f) => f.archived && form.ingredients.some((i) => i.ref === f.id)),
  ];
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
    gramsPerUnit: form.unit ? number("conversion", form.gramsPerUnit) : null,
    usual: number(
      "usual",
      pieces && form.gramsPerUnit && form.usual ? form.usual / form.gramsPerUnit : form.usual,
    ),
    yieldGrams: recipe ? number("yield", food.yieldGrams) : null,
  };
  draft.nutrients = { ...form.nutrients };
  if (!recipe && !meal) {
    for (const key of nutrientKeys) draft.nutrients[key] = number(key, form.nutrients[key]);
  }
  let issue = "";
  if (pieces && draft.usual !== null) {
    try {
      draft.usual = measure(draft.usual, "pc", basis, draft.gramsPerUnit).resolved;
    } catch {
      issue = "Set a positive amount per piece and quantity.";
    }
  }
  if (recipe && (!existing || editKind(food, draft) === "review")) {
    try {
      draft.nutrients =
        existing && food.kind === "recipe"
          ? checkedRecipe({ foods: items, foodVersions: [...(recorded ?? []), ...items] }, draft).nutrients
          : recipeValues(form.ingredients, items, draft.yieldGrams ?? 0);
    } catch (reason) {
      issue = reason instanceof Error ? reason.message : "Check the ingredients.";
    }
  }
  const mode = existing ? editKind(food, draft) : "create";
  async function submit() {
    if (working || busy) return;
    if (mode === "copy") {
      duplicate(draft);
      return;
    }
    if (mode !== "review") {
      await save(draft);
      return;
    }
    wait(true);
    setError("");
    try {
      if (review) {
        const record = await commitCorrection(review, generation, operation);
        corrected(record.after.foodLog.length);
      } else {
        const state = await readFoodState();
        show(previewCorrection(state, draft.id, draft.nutrients, draft));
      }
    } catch (e) {
      show(undefined);
      setError((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const changeMethod = (next: "recipe" | "manual") => {
    if (next === form.kind) return;
    if (recipe) remember(form.ingredients);
    setForm({ ...form, kind: next, ingredients: next === "recipe" ? methodParts : [] });
  };
  if (review)
    return (
      <div className={c.stack}>
        <Review impact={review} />
        <div className={c.footer}>
          <Button disabled={working} onClick={() => void submit()}>
            Save and update all
          </Button>
          <Button disabled={working} variant="outline" onClick={() => duplicate(draft)}>
            Save as new {recipe || manual ? "dish" : "product"}
          </Button>
          <Button disabled={working} variant="quiet" onClick={() => show(undefined)}>
            Back to edit
          </Button>
        </div>
      </div>
    );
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
        void submit();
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
      {food.kind === "product" && (
        <div className={c.choices}>
          {(["g", "ml"] as const).map((b) => (
            <Button
              key={b}
              variant={basis === b ? "filled" : "soft"}
              aria-pressed={basis === b}
              onClick={() => {
                if (b === basis) return;
                if (
                  (food.usual ||
                    food.unit ||
                    Object.values(food.nutrients).some((n) => n !== null) ||
                    Object.keys(text).length) &&
                  !confirm("Clear serving and nutrition values for the new label basis?")
                )
                  return;
                setText({});
                setForm({
                  ...form,
                  basis: b,
                  unit: "",
                  gramsPerUnit: null,
                  usualUnit: b,
                  usual: null,
                  nutrients: { kcal: null, protein: null, carbs: null, fat: null },
                });
              }}
            >
              Per 100 {b}
            </Button>
          ))}
        </div>
      )}
      {(manual || recipe) && (
        <div className={c.choices}>
          <Button
            variant={manual ? "filled" : "soft"}
            aria-pressed={manual}
            onClick={() => changeMethod("manual")}
          >
            Known nutrition
          </Button>
          <Button
            variant={recipe ? "filled" : "soft"}
            aria-pressed={recipe}
            onClick={() => changeMethod("recipe")}
          >
            Ingredients
          </Button>
        </div>
      )}
      {mode === "copy" && (
        <p className={c.small}>
          Changing units or method creates a new food. Existing entries keep their values.
        </p>
      )}
      {(meal || recipe) && (
        <>
          <h3 className={c.title}>{meal ? "Usual items" : "Ingredients"}</h3>
          {form.ingredients.map((part, index) => (
            <Ingredient
              key={index}
              part={part}
              index={index}
              candidates={candidates}
              text={text[index]}
              update={(next, raw) => {
                setForm({
                  ...form,
                  ingredients: form.ingredients.map((item, i) => (index === i ? next : item)),
                });
                setText({ ...text, [index]: raw });
              }}
              remove={() => {
                setForm({ ...form, ingredients: form.ingredients.filter((_, i) => i !== index) });
                const next = { ...text };
                for (let i = index; i < form.ingredients.length; i++) {
                  if (text[i + 1] !== undefined) next[i] = text[i + 1];
                  else delete next[i];
                }
                setText(next);
              }}
            />
          ))}
          <Button
            variant="outline"
            disabled={!candidates.some((f) => !f.archived)}
            onClick={() => {
              const item = candidates.find((f) => !f.archived);
              if (item)
                setForm({
                  ...form,
                  ingredients: [...form.ingredients, usualIngredient(item)],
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
          {entry("yield", "Cooked yield", form.yieldGrams)}
          {!issue && draft.yieldGrams && (
            <div className={c.panel}>
              <strong>Batch · {displayAmount(draft.yieldGrams)} g</strong>
              {nutrientKeys
                .map(
                  (k) =>
                    displayAmount(
                      draft.nutrients[k] === null ? null : (draft.nutrients[k] * draft.yieldGrams!) / 100,
                    ) +
                    " " +
                    (k === "kcal" ? "" : "g ") +
                    k,
                )
                .join(" · ")}
            </div>
          )}
          <p className={c.small}>
            {issue ||
              "Per 100 g · " +
                nutrientKeys.map((k) => displayAmount(draft.nutrients[k]) + " " + k).join(" · ")}
          </p>
        </>
      )}
      {!recipe && !meal && (
        <details open={!existing || manual}>
          <summary className={c.line}>
            {manual ? "Known nutrition" : "Label values"} · per 100 {basis} ·{" "}
            {displayAmount(draft.nutrients.kcal)} kcal
          </summary>

          <p className={c.small}>Leave unknown values blank. Enter 0 for zero.</p>
          {nutrientKeys.map((k) =>
            entry(
              k,
              { kcal: "Calories", protein: "Protein", carbs: "Carbs", fat: "Fat" }[k],
              form.nutrients[k],
              k === "kcal" ? "kcal" : "g",
              0,
            ),
          )}
        </details>
      )}
      {!meal && (
        <>
          <div className={c.choices}>
            <Button
              aria-pressed={!pieces}
              variant={pieces ? "soft" : "filled"}
              onClick={() => {
                if (!pieces) return;
                setForm({ ...form, usualUnit: basis, unit: draft.gramsPerUnit ? form.unit : "" });
                setText({ ...text, usual: draft.usual ? String(draft.usual) : "" });
              }}
            >
              {basis === "g" ? "Grams" : "Milliliters"}
            </Button>
            <Button
              aria-pressed={pieces}
              variant={pieces ? "filled" : "soft"}
              onClick={() => {
                if (!pieces) {
                  if (
                    draft.usual &&
                    !draft.gramsPerUnit &&
                    !confirm("Clear the usual portion to enter a piece count?")
                  )
                    return;
                  setForm({ ...form, unit: form.unit || "pc", usualUnit: "pc" });
                  setText({
                    ...text,
                    usual: draft.usual && draft.gramsPerUnit ? String(draft.usual / draft.gramsPerUnit) : "",
                  });
                }
              }}
            >
              Pieces
            </Button>
          </div>
          {(pieces || form.unit) && (
            <>
              <Field
                label="Unit name"
                value={form.unit}
                placeholder="pc"
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
              />
              {entry(
                "conversion",
                basis === "g" ? "Weight per piece" : "Volume per piece",
                form.gramsPerUnit,
                basis,
              )}
            </>
          )}
          {entry(
            "usual",
            "Usual portion",
            pieces && form.gramsPerUnit && form.usual ? form.usual / form.gramsPerUnit : form.usual,
            pieces ? "pc" : basis,
          )}
          {!issue && draft.usual !== null && draft.usual > 0 && (
            <div className={c.panel}>
              Per usual portion · {displayAmount(draft.usual)} {basis}
              <strong>
                {displayAmount(
                  draft.nutrients.kcal === null ? null : (draft.nutrients.kcal * draft.usual) / 100,
                )}{" "}
                kcal ·{" "}
                {displayAmount(
                  draft.nutrients.protein === null ? null : (draft.nutrients.protein * draft.usual) / 100,
                )}{" "}
                g protein
              </strong>
            </div>
          )}
        </>
      )}
      {error && (
        <p role="alert" className={c.error}>
          {error}
        </p>
      )}
      <div className={c.footer}>
        {mode === "review" && (
          <span className={c.small}>Review linked history or save a separate copy for future meals.</span>
        )}
        <Button type="submit" disabled={busy || working}>
          {mode === "review"
            ? "Review changes"
            : mode === "copy"
              ? "Create separate copy"
              : existing
                ? "Save changes"
                : "Save " + (meal ? "template" : recipe || manual ? "dish" : "product")}
        </Button>
        <Button variant="quiet" onClick={cancel} disabled={busy}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
