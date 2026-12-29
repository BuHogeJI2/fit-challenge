import { FoodDetails } from "../food-details";
import { foodTitle, usualRows } from "../../lib/nutrition/serving";
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { getDataGeneration } from "../../lib/db";
import { listFoods, recentFoods, saveFood, savePortions } from "../../lib/db/food.repo";
import { blankFood, uniqueRecent, startPortion } from "../../lib/nutrition/entry";
import { displayAmount, findFoods } from "../../lib/nutrition/nutrients";
import type { TFood } from "../../lib/nutrition/food.types";
import { Button, Field, Sheet, useToast } from "../ui";
import { FoodEditor } from "./food-editor";
import { Portions } from "./portions";
import { foodJournalClasses as c } from "./food-journal.styles";
import type { IFoodLogProps } from "./food-journal.types";

const tabs = ["Recent", "Products", "Dishes", "Templates", "Archived"] as const;
const types = { product: "Products", manual: "Dishes", recipe: "Dishes", meal: "Templates" };

export function FoodLog({
  date,
  today,
  section = "Breakfast",
  initial,
  source,
  library = false,
  close,
}: IFoodLogProps) {
  const foods = useLiveQuery(listFoods, []);
  const recent = useLiveQuery(recentFoods, []);
  const generation = useLiveQuery(getDataGeneration, []);
  const toast = useToast();
  const [query, search] = useState("");
  const [tab, select] = useState<(typeof tabs)[number]>(library ? "Products" : "Recent");
  const [detail, details] = useState<string | undefined>(source);
  const [edit, setEdit] = useState<TFood | null>(null);
  const [rows, setRows] = useState(initial ?? null);
  const [busy, wait] = useState(false);
  const [error, setError] = useState("");
  const [dirty, mark] = useState(false);
  if (!foods || !recent || generation === undefined) return null;
  const selected = foods.find((f) => f.id === detail);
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
      const data = usualRows(food, foods);
      setError("");
      setRows(startPortion(data, date, section));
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
    ? (edit.revision ? "Edit " : "New ") + foodTitle(edit).toLowerCase()
    : rows?.[0]?.revision
      ? "Edit portion"
      : selected && !rows
        ? foodTitle(selected) + " details"
        : library && !rows
          ? "Create food"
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
          if (rows || edit || selected) mark(true);
        }}
        onClickCapture={(event) => {
          if (
            (rows || edit || selected) &&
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
                else details(saved.id);
              })
            }
          />
        ) : rows ? (
          <Portions
            onSource={(id) => {
              if (!dirty || confirm("Discard portion edits?")) {
                mark(false);
                setRows(null);
                details(id);
              }
            }}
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
        ) : selected ? (
          <FoodDetails
            key={selected.id}
            food={selected}
            foods={foods}
            generation={generation}
            edit={setEdit}
            add={add}
            back={() => {
              if (library) close();
              else details(undefined);
              mark(false);
            }}
            settled={() => mark(false)}
            archive={(f) => void archive(f)}
            duplicate={(f) => {
              setEdit({
                ...f,
                id: crypto.randomUUID(),
                revision: 0,
                pinned: false,
                archived: false,
                name: f.name + " copy",
              });
              mark(false);
            }}
          />
        ) : (
          <>
            {!library && (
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
              </>
            )}
            <div className={c.choices}>
              <Button size="sm" variant="outline" onClick={() => setEdit(blankFood("product", query))}>
                + Product
              </Button>
              <Button size="sm" variant="outline" onClick={() => setEdit(blankFood("manual", query))}>
                + Dish
              </Button>
              <Button size="sm" variant="outline" onClick={() => setEdit(blankFood("meal", query))}>
                + Saved meal
              </Button>
            </div>
            {!library && !visible.length && (
              <p className={c.small}>
                {tab === "Recent" && !query ? "Search or create your first item." : "No results."}
              </p>
            )}
            {!library &&
              visible.map((item) => (
                <div key={item.id} className={c.row}>
                  <button
                    type="button"
                    className={c.pick}
                    disabled={busy}
                    onClick={() => (library || item.archived ? details(item.id) : add(item))}
                  >
                    <span>
                      <strong>{item.name}</strong> {item.brand}
                      <span className={c.detail}>
                        {item.kind === "meal"
                          ? item.ingredients.length + " items"
                          : displayAmount(item.nutrients.kcal) +
                            " kcal · " +
                            displayAmount(item.nutrients.protein) +
                            " g protein / 100 " +
                            (item.basis ?? "g")}
                        {item.usual && " · " + item.usual + " " + (item.basis ?? "g")}
                      </span>
                    </span>
                    {!library && !item.archived && <span>＋</span>}
                  </button>
                  {!library && !item.archived && (
                    <Button
                      variant="quiet"
                      size="sm"
                      onClick={() => {
                        details(item.id);
                      }}
                    >
                      Details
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
