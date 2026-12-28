import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { getDataGeneration } from "../../lib/db";
import { listFoods, recentFoods, saveFood, savePortions } from "../../lib/db/food.repo";
import { blankFood, uniqueRecent, startPortion } from "../../lib/nutrition/entry";
import { displayAmount, findFoods, portionRows } from "../../lib/nutrition/nutrients";
import type { TFood } from "../../lib/nutrition/food.types";
import { Button, Field, Sheet, useToast } from "../ui";
import { FoodEditor } from "./food-editor";
import { Portions } from "./portions";
import { foodJournalClasses as c } from "./food-journal.styles";
import type { IFoodLogProps } from "./food-journal.types";

const tabs = ["Recent", "Products", "Recipes", "Meals", "Archived"] as const;
const types = { product: "Products", manual: "Recipes", recipe: "Recipes", meal: "Meals" };

export function FoodLog({
  date,
  today,
  section = "Breakfast",
  initial,
  library = false,
  close,
}: IFoodLogProps) {
  const foods = useLiveQuery(listFoods, []);
  const recent = useLiveQuery(recentFoods, []);
  const generation = useLiveQuery(getDataGeneration, []);
  const toast = useToast();
  const [query, search] = useState("");
  const [tab, select] = useState<(typeof tabs)[number]>(library ? "Products" : "Recent");
  const [edit, setEdit] = useState<TFood | null>(null);
  const [rows, setRows] = useState(initial ?? null);
  const [busy, wait] = useState(false);
  const [error, setError] = useState("");
  const [dirty, mark] = useState(false);
  if (!foods || !recent || generation === undefined) return null;
  const dismiss = () => {
    if (!busy) close();
  };
  const cancel = () => {
    if (dirty && !confirm("Discard unsaved food changes?")) return;
    setEdit(null);
    setRows(null);
    mark(false);
    setError("");
  };
  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    setError("");
    wait(true);
    try {
      await action();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save. Try again.");
    } finally {
      wait(false);
    }
  };
  const add = (food: TFood) => {
    try {
      const data = portionRows(food, foods, food.usual ?? 100);
      setError("");
      if (initial?.[0]?.revision) {
        if (data.length !== 1 || data[0].ref === initial[0].ref) {
          setRows(initial);
          return;
        }
        setRows([{ ...initial[0], ...data[0] }]);
      } else setRows(startPortion(data, date, section));
    } catch {
      setError("A meal item was archived. Update the meal to log it.");
    }
  };
  const visible =
    tab === "Archived"
      ? findFoods(
          foods.filter((item) => item.archived).map((item) => ({ ...item, archived: false })),
          query,
        ).map((item) => ({ ...item, archived: true }))
      : tab === "Recent" && !query
        ? uniqueRecent(recent, foods)
        : findFoods(foods, query).filter((item) => tab === "Recent" || types[item.kind] === tab);
  const archive = (food: TFood) =>
    run(async () => {
      await saveFood({ ...food, archived: !food.archived }, generation);
      toast.show({ message: food.archived ? "Food restored." : "Food archived." });
    });
  const title = edit
    ? (edit.revision ? "Edit " : "New ") + (edit.kind === "manual" ? "manual recipe" : edit.kind)
    : rows?.[0]?.revision
      ? "Edit portion"
      : library && !rows
        ? "My library"
        : "Add food";
  return (
    <Sheet open dirty={dirty} title={title} onClose={dismiss}>
      {error && (
        <p role="alert" className={c.error}>
          {error}
        </p>
      )}
      <div
        className={c.stack}
        onChange={() => {
          if (rows || edit) mark(true);
        }}
        onClickCapture={(event) => {
          if (
            (rows || edit) &&
            event.target instanceof Element &&
            event.target.closest("button[aria-label^=Increase],button[aria-label^=Decrease]")
          )
            mark(true);
        }}
      >
        {edit ? (
          <FoodEditor
            food={edit}
            items={foods}
            busy={busy}
            cancel={cancel}
            save={(draft) =>
              run(async () => {
                const saved = await saveFood(draft, generation);
                mark(false);
                setEdit(null);
                search("");
                select(types[draft.kind] as (typeof tabs)[number]);
                if (!library && !draft.revision) add(saved);
              })
            }
          />
        ) : rows ? (
          <Portions
            rows={rows}
            foods={foods}
            today={today}
            busy={busy}
            cancel={cancel}
            save={(items) =>
              run(async () => {
                await savePortions(items, generation);
                toast.show({ message: "Saved to " + items[0].section + " · " + items[0].date });
                mark(false);
                close();
              })
            }
          />
        ) : (
          <>
            <Field
              label="Search foods"
              type="search"
              autoComplete="off"
              value={query}
              onChange={(event) => search(event.target.value)}
            />
            <div className={c.choices}>
              {tabs.map((name) => (
                <Button
                  size="sm"
                  key={name}
                  variant={tab === name ? "filled" : "quiet"}
                  aria-pressed={tab === name}
                  onClick={() => select(name)}
                >
                  {name}
                </Button>
              ))}
            </div>
            <div className={c.choices}>
              <Button size="sm" variant="outline" onClick={() => setEdit(blankFood("product", query))}>
                + Product
              </Button>
              <Button size="sm" variant="outline" onClick={() => setEdit(blankFood("manual", query))}>
                + Manual recipe
              </Button>
              <Button size="sm" variant="outline" onClick={() => setEdit(blankFood("recipe", query))}>
                + Recipe
              </Button>
              <Button size="sm" variant="outline" onClick={() => setEdit(blankFood("meal", query))}>
                + Saved meal
              </Button>
            </div>
            {!visible.length && (
              <p className={c.small}>
                {tab === "Recent" && !query ? "Search or create your first item." : "No results."}
              </p>
            )}
            {visible.map((item) => (
              <div key={item.id} className={c.row}>
                <button
                  type="button"
                  className={c.pick}
                  disabled={busy || item.archived || Boolean(initial?.[0]?.revision && item.kind === "meal")}
                  onClick={() => add(item)}
                >
                  <span>
                    <strong>{item.name}</strong> {item.brand}
                    <span className={c.detail}>
                      {item.kind === "meal"
                        ? item.ingredients.length + " items"
                        : displayAmount(item.nutrients.kcal) +
                          " kcal · " +
                          displayAmount(item.nutrients.protein) +
                          " g protein / 100 g"}
                      {item.usual && " · " + item.usual + " g"}
                    </span>
                  </span>
                  {!item.archived && <span>＋</span>}
                </button>
                {!item.archived && (
                  <Button
                    variant="quiet"
                    size="sm"
                    onClick={() => {
                      setEdit(foods.find((f) => f.id === item.id) ?? item);
                    }}
                  >
                    Edit
                  </Button>
                )}
                <Button
                  variant="quiet"
                  disabled={busy}
                  size="sm"
                  onClick={() => void archive(foods.find((f) => f.id === item.id) ?? item)}
                >
                  {item.archived ? "Restore" : "Archive"}
                </Button>
              </div>
            ))}
          </>
        )}
      </div>
    </Sheet>
  );
}
