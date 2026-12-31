import { PortionControl } from "../food-journal/portion-control";
import { equivalent, multiplier } from "../../lib/nutrition/portion-value";
import { repeatClasses as styles } from "./meal-repeat.styles";
import { Icon } from "../ui/icon";
import { useState, useRef } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { listFoods, savePortions, undoFoodAdd } from "../../lib/db/food.repo";
import { repeatDraft, resolveCopy, extraItems } from "../../lib/nutrition/meal-repeat";
import { sumPortions, displayAmount } from "../../lib/nutrition/nutrients";
import { rankFoods } from "../../lib/nutrition/library";
import { formatFullDate } from "../../lib/dates";
import { Button, Field, Sheet, useToast } from "../ui";
import { foodJournalClasses as c } from "../food-journal/food-journal.styles";
import type { IRepeatProps } from "./meal-repeat.types";

export function MealRepeat({ source, date, generation, close }: IRepeatProps) {
  const foods = useLiveQuery(listFoods, []);
  const [items, set] = useState(() => repeatDraft(source, date));
  const [batch] = useState(() => crypto.randomUUID());
  const [expanded, expand] = useState("");
  const touch = useRef<{ x: number; y: number } | null>(null);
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
      await savePortions(rows, generation, { emptyMeal: true, source });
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
          <div className={styles.group}>
            {items.map(({ entry, value, original }, i) => {
              const food = foods.find((f) => f.id === entry.ref);
              const current = { ...value, factor: value.factor ?? food?.gramsPerUnit ?? null };
              const prior = equivalent(original / multiplier(current));
              const nutrition = current.resolved
                ? sumPortions([{ ...entry, grams: current.resolved }])
                : null;
              const open = expanded === entry.id;
              return (
                <div
                  key={entry.id}
                  className={styles.item}
                  onTouchStart={(event) => {
                    const point = event.touches[0];
                    touch.current = { x: point.clientX, y: point.clientY };
                  }}
                  onTouchEnd={(event) => {
                    const point = event.changedTouches[0];
                    const start = touch.current;
                    touch.current = null;
                    if (start && start.x - point.clientX > 50 && Math.abs(start.y - point.clientY) < 30)
                      expand(entry.id);
                  }}
                >
                  <button
                    className={styles.name}
                    aria-expanded={open}
                    disabled={busy}
                    onClick={() => expand(open ? "" : entry.id)}
                  >
                    <strong>{entry.name}</strong>
                    {nutrition && (
                      <span className={c.small}>
                        {displayAmount(nutrition.kcal)} kcal · {displayAmount(nutrition.protein)} g protein
                      </span>
                    )}
                    {!!original && current.resolved !== original && (
                      <span className={styles.was}>
                        Was {prior.approximate && "≈ "}
                        {prior.text} {current.unit === "pc" ? "pcs" : current.unit}
                      </span>
                    )}
                  </button>
                  <PortionControl
                    compact
                    expanded={open}
                    value={current}
                    label={entry.name + " portion"}
                    usual={food?.usual}
                    disabled={busy}
                    change={(value) => {
                      fail("");
                      set(items.map((item, idx) => (idx === i ? { ...item, value } : item)));
                    }}
                  />
                  {open && (
                    <Button
                      variant="quiet"
                      className={c.error}
                      disabled={busy}
                      onClick={() => {
                        fail("");
                        expand("");
                        set(items.filter((_, idx) => i !== idx));
                      }}
                    >
                      Remove {entry.name}
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
          <span className={c.small}>Tap a name for options or swipe left to remove.</span>
          <div className={c.footer}>
            {(error || issue) && (
              <p role="alert" className={c.error}>
                {error || issue}
              </p>
            )}
            <div className={c.row}>
              <strong className={c.metric}>{displayAmount(values.kcal)} kcal</strong>
              <strong className={c.total}>{displayAmount(values.protein)} g protein</strong>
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
