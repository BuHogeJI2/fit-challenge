import { Icon } from "../ui/icon";
import { useState, useRef } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { listFoods, savePortions, undoFoodAdd } from "../../lib/db/food.repo";
import { repeatDraft, resolveCopy, extraItems } from "../../lib/nutrition/meal-repeat";
import { sumPortions, displayAmount } from "../../lib/nutrition/nutrients";
import { rankFoods } from "../../lib/nutrition/library";
import { formatFullDate } from "../../lib/dates";
import { Button, Field, Sheet, Stepper, useToast } from "../ui";
import { foodJournalClasses as c } from "../food-journal/food-journal.styles";
import type { IRepeatProps } from "./meal-repeat.types";

export function MealRepeat({ source, date, generation, close }: IRepeatProps) {
  const foods = useLiveQuery(listFoods, []);
  const [items, set] = useState(() => repeatDraft(source, date));
  const [batch] = useState(() => crypto.randomUUID());
  const [adding, add] = useState(false);
  const [query, search] = useState("");
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const pending = useRef(false);
  const toast = useToast();
  const meal = source[0].section;
  if (!foods) return <p role="status">Loading foods…</p>;
  const selection = rankFoods(foods, [], query).filter((f) => f.kind !== "meal");
  const preview = () => {
    try {
      return { rows: resolveCopy(items, foods, batch), issue: "" };
    } catch (e) {
      return { rows: [], issue: (e as Error).message };
    }
  };
  const { rows, issue } = preview();
  const values = sumPortions(rows);

  async function save() {
    if (pending.current || !rows.length) return;
    pending.current = true;
    wait(true);
    try {
      await savePortions(rows, generation, { emptyMeal: true });
      toast.show({
        message: meal + " added",
        action: {
          label: "Undo",
          onAction: async () => {
            const ok = await undoFoodAdd(rows, generation);
            toast.show({ message: ok ? "Meal undone." : "Meal changed. Undo unavailable." });
          },
        },
      });
      close();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
      pending.current = false;
    }
  }

  return (
    <Sheet
      open
      title={"Repeat " + meal.toLowerCase()}
      dirty={false}
      onClose={() => {
        if (!pending.current) close();
      }}
    >
      <span className={c.small}>
        From {formatFullDate(source[0].date)} → {formatFullDate(date)} · {meal}
      </span>
      {adding ? (
        <div className={c.stack}>
          <Field label="Find item" type="search" value={query} onChange={(e) => search(e.target.value)} />
          <Button variant="outline" onClick={() => add(false)}>
            Back to review
          </Button>
          {selection.length === 0 && <p>No matching foods.</p>}
          {selection.map((f) => (
            <button
              key={f.id}
              className={c.line}
              onClick={() => {
                set([...items, ...extraItems(f, foods, date, meal)]);
                search("");
                add(false);
                fail("");
              }}
            >
              {f.name} {f.brand} <Icon name="Plus" />
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className={c.row}>
            <strong>Review items</strong>
            <Button disabled={busy} variant="quiet" onClick={() => add(true)}>
              Add item
            </Button>
          </div>
          {items.map(({ entry, amount, original }, i) => (
            <div className={c.panel} key={entry.id}>
              <div className={c.row}>
                <strong>{entry.name}</strong>
                <Button
                  variant="quiet"
                  aria-label={"Remove " + entry.name}
                  disabled={busy}
                  onClick={() => set(items.filter((_, idx) => i !== idx))}
                >
                  ×
                </Button>
              </div>
              <span className={c.small}>
                {original
                  ? "Was " + displayAmount(original, 3) + " " + (entry.measurement?.basis ?? "g")
                  : "Added here"}
              </span>
              <Stepper
                label={"Portion " + (i + 1)}
                value={amount}
                unit={entry.measurement?.unit ?? "g"}
                step={entry.measurement?.unit === "pc" ? 1 : 5}
                min={0.001}
                precision={3}
                disabled={busy}
                onValue={(amount) => set(items.map((item, idx) => (idx === i ? { ...item, amount } : item)))}
              />
              {rows[i] && (
                <span>
                  {displayAmount(sumPortions([rows[i]]).kcal)} kcal ·{" "}
                  {displayAmount(sumPortions([rows[i]]).protein)} g protein
                </span>
              )}
            </div>
          ))}
          <div className={c.footer}>
            {(error || issue) && (
              <p role="alert" className={c.error}>
                {error || issue}
              </p>
            )}
            <div className={c.row}>
              <strong>{displayAmount(values.kcal)} kcal</strong>
              <strong>{displayAmount(values.protein)} g protein</strong>
            </div>
            <Button disabled={!rows.length || busy} onClick={() => void save()}>
              Add {rows.length} {rows.length === 1 ? "item" : "items"} to {meal}
            </Button>
            <Button disabled={busy} variant="quiet" onClick={close}>
              Cancel
            </Button>
          </div>
        </>
      )}
    </Sheet>
  );
}
