import { Loading } from "../ui/loading";
import { Icon } from "../ui/icon";
import { formatFullDate } from "../../lib/dates";
import { navigateApp, appHref } from "../../lib/navigation";
import { ChangeHistory } from "../food-details/change-history";
import { FoodDetails } from "../food-details";
import { foodTitle, usualRows } from "../../lib/nutrition/serving";
import { FoodPicker } from "../food-picker";
import { FoodLibrary } from "../food-library";
import { useState, useRef } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { getDataGeneration } from "../../lib/db";
import { listFoods, undoFoodAdd, recentFoods, saveFood, savePortions } from "../../lib/db/food.repo";
import { blankFood, startPortion } from "../../lib/nutrition/entry";
import type { TFood, TFoodEntry } from "../../lib/nutrition/food.types";
import { Button, Sheet, useToast, type TToast } from "../ui";
import { FoodEditor } from "./food-editor";
import { Portions } from "./portions";
import { foodJournalClasses as c } from "./food-journal.styles";
import type { IFoodLogProps } from "./food-journal.types";

export function FoodLog({
  date,
  today,
  section = "",
  initial,
  remove,
  source,
  library = false,
  close,
}: IFoodLogProps) {
  const foods = useLiveQuery(listFoods, []);
  const recent = useLiveQuery(recentFoods, []);
  const generation = useLiveQuery(getDataGeneration, []);
  const toast = useToast();
  const [query, search] = useState("");
  const [meal, choose] = useState(section);
  const [creating, create] = useState(false);
  const [browse, setBrowse] = useState(false);
  const [feedback, notify] = useState<TToast>();
  const retry = useRef<{ food: TFoodEntry[]; key: string } | null>(null);
  const pending = useRef(false);
  const [checked, check] = useState("");
  const timer = useRef<number | undefined>(undefined);
  const [detail, details] = useState<string | undefined>(source);
  const [edit, setEdit] = useState<TFood | null>(null);
  const [rows, setRows] = useState(initial ?? null);
  const [busy, wait] = useState(false);
  const [error, setError] = useState("");
  const [history, showHistory] = useState<string | null>(null);
  const position = useRef(0);
  const historyView = (value: string | null) => {
    const sheet = document.querySelector("dialog[open]");
    if (sheet && history === null) position.current = sheet.scrollTop;
    showHistory(value);
    requestAnimationFrame(() => {
      if (sheet) sheet.scrollTop = value === null ? position.current : 0;
    });
  };
  const [dirty, mark] = useState(false);
  if (!foods || !recent || generation === undefined)
    return (
      <Sheet open title="Food" onClose={close}>
        <Loading label="food picker" />
      </Sheet>
    );
  const selected = foods.find((f) => f.id === detail);
  const dismiss = () => {
    if (!busy) {
      if (feedback) toast.show(feedback);
      close();
    }
  };
  const cancel = () => {
    if (dirty && !confirm("Discard unsaved food changes?")) return;
    setEdit(null);
    setRows(null);
    mark(false);
    setError("");
  };
  const run = async (action: () => Promise<void>) => {
    if (pending.current) return;
    pending.current = true;
    setError("");
    wait(true);
    try {
      await action();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save. Try again.");
    } finally {
      pending.current = false;
      wait(false);
    }
  };
  const record = async (items: TFoodEntry[], quick = false) => {
    await savePortions(items, generation);
    retry.current = null;
    const notice: TToast = {
      message: items[0].revision
        ? "Portion updated."
        : (items.length > 1 ? "Meal" : items[0].name) +
          " added to " +
          items[0].section +
          " · " +
          formatFullDate(items[0].date),
    };
    if (!items[0].revision)
      notice.action = {
        label: "Undo",
        onAction: async () => {
          const done = await undoFoodAdd(items, generation);
          const result = { message: done ? "Addition undone." : "Entry changed. Undo unavailable." };
          check("");
          notify(result);
          if (!document.querySelector("dialog[open]")) toast.show(result);
        },
      };
    mark(false);
    if (quick) {
      notify(notice);
      check(items[0].templateId ?? items[0].ref);
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => check(""), 850);
    } else {
      toast.show(notice);
      close();
    }
  };
  const add = (food: TFood, quick = false) => {
    try {
      const key = JSON.stringify([food.id, food.revision, date, meal]);
      const items =
        retry.current?.key === key
          ? retry.current.food
          : startPortion(usualRows(food, foods), date, meal, food.kind === "meal" ? food.id : undefined);
      setError("");
      if (quick && meal && (food.usual || food.kind === "meal")) {
        retry.current = { key, food: items };
        void run(() => record(items, true));
      } else setRows(items);
    } catch {
      const missing = food.ingredients.filter((part) => !foods.some((f) => f.id === part.ref && !f.archived));
      setError(
        "Review unavailable items in Library: " +
          missing.map((p) => foods.find((f) => f.id === p.ref)?.name ?? "Unknown item").join(", "),
      );
    }
  };
  const duplicate = (f: TFood) => {
    setEdit({
      ...f,
      id: crypto.randomUUID(),
      revision: 0,
      pinned: false,
      archived: false,
      name: f.name + " copy",
    });
    mark(false);
  };
  const archive = (food: TFood) =>
    run(async () => {
      await saveFood({ ...food, archived: !food.archived }, generation);
      toast.show({ message: food.archived ? "Food restored." : "Food archived." });
    });
  const picker = !creating && !edit && !selected && !browse && !rows && !library;
  const title =
    history !== null
      ? history
        ? "Correction saved"
        : "Change history"
      : edit
        ? (edit.revision ? "Edit " : "New ") + foodTitle(edit).toLowerCase()
        : rows?.[0]?.revision
          ? "Edit portion"
          : selected && !rows
            ? foodTitle(selected) + " details"
            : (creating || library) && !rows
              ? "Create food"
              : rows
                ? "Choose portion"
                : browse
                  ? "Library"
                  : meal
                    ? "Add to " + meal
                    : "Add food";
  return (
    <Sheet open dirty={dirty} title={title} onClose={dismiss}>
      {!library && (
        <div hidden={!picker}>
          <FoodPicker
            key={meal}
            checked={checked}
            date={date}
            today={today}
            foods={foods}
            logs={recent}
            busy={busy}
            query={query}
            search={search}
            meal={meal}
            choose={choose}
            select={add}
            create={() => create(true)}
            browse={() => setBrowse(true)}
          />
        </div>
      )}
      {error && (
        <p role="alert" className={c.error}>
          {error}
          {picker && retry.current && (
            <Button
              variant="quiet"
              disabled={busy}
              onClick={() => {
                const attempt = retry.current;
                if (attempt) void run(() => record(attempt.food, true));
              }}
            >
              Retry
            </Button>
          )}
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
            key={edit.id}
            generation={generation}
            duplicate={duplicate}
            corrected={(record) => {
              historyView(record.id);
              mark(false);
              setEdit(null);
              details(edit.id);
            }}
            food={edit}
            items={foods}
            busy={busy}
            cancel={cancel}
            save={(draft) =>
              run(async () => {
                const saved = await saveFood(draft, generation);
                mark(false);
                setEdit(null);

                if (creating && !library && !draft.revision) {
                  create(false);
                  add(saved);
                } else details(saved.id);
              })
            }
          />
        ) : rows ? (
          <>
            {" "}
            <Portions
              key={rows[0].id}
              onSource={(id) => {
                if (!dirty || confirm("Discard portion edits?")) {
                  mark(false);
                  setRows(null);
                  details(id);
                  setEdit(foods.find((f) => f.id === id) ?? null);
                }
              }}
              rows={rows}
              foods={foods}
              today={today}
              busy={busy}
              cancel={cancel}
              save={(items) => run(() => record(items))}
            />
            {!!rows[0].revision && (
              <>
                <Button
                  disabled={busy}
                  variant="outline"
                  onClick={() => {
                    setRows(startPortion(rows, today, rows[0].section));
                    mark(false);
                  }}
                >
                  Repeat entry
                </Button>
                {remove && (
                  <Button
                    disabled={busy}
                    variant="quiet"
                    className={c.error}
                    onClick={() => void run(() => remove(rows[0]))}
                  >
                    Delete entry
                  </Button>
                )}
              </>
            )}
          </>
        ) : selected && history !== null ? (
          <ChangeHistory food={selected} generation={generation} saved={history} show={historyView} />
        ) : selected ? (
          <FoodDetails
            key={selected.id}
            food={selected}
            foods={foods}
            history={() => historyView("")}
            edit={setEdit}
            add={add}
            back={() => {
              if (library) close();
              else details(undefined);
              mark(false);
            }}

            archive={(f) => void archive(f)}
            duplicate={duplicate}
            pin={(f) =>
              void run(async () => {
                await saveFood({ ...f, pinned: !f.pinned }, generation);
              })
            }
          />
        ) : (
          <>
            {!library &&
              (browse ? (
                <>
                  <Button variant="quiet" onClick={() => setBrowse(false)}>
                    <Icon name="Left" /> Back to picker
                  </Button>
                  <FoodLibrary open={(food) => details(food?.id)} />
                </>
              ) : null)}
            {(library || creating) && (
              <div className={c.stack}>
                <button
                  className={c.creation}
                  aria-label="+ Product"
                  onClick={() => setEdit(blankFood("product", query))}
                >
                  <strong className={c.title}>Product</strong>
                  <span>Use the label per 100 g or 100 ml.</span>
                  <span className={c.small}>Milk, yogurt, eggs</span>
                </button>
                <button
                  className={c.creation}
                  aria-label="+ Dish"
                  onClick={() => setEdit(blankFood("manual", query))}
                >
                  <strong className={c.title}>Dish</strong>
                  <span>Enter known nutrition or calculate from ingredients and cooked yield.</span>
                  <span className={c.small}>Cottage cheese bake, chicken with rice</span>
                </button>
                <strong>Meal template</strong>
                <span className={c.small}>
                  Save portions together from a meal menu in the journal. Each stays editable.
                </span>
                <Button
                  variant="outline"
                  onClick={() => navigateApp(appHref("/food", { date }), { replace: true })}
                >
                  Go to journal
                </Button>
                {!library && (
                  <Button variant="quiet" onClick={() => create(false)}>
                    Back to picker
                  </Button>
                )}
              </div>
            )}
          </>
        )}
      </div>
      {picker && (
        <div className={c.feedback} role="status">
          <span className={c.message}>{feedback?.message}</span>
          {feedback?.action && (
            <Button
              variant="quiet"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await feedback.action?.onAction();
                })
              }
            >
              Undo
            </Button>
          )}
        </div>
      )}
    </Sheet>
  );
}
