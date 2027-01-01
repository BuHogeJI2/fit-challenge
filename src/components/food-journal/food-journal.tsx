import { Loading } from "../ui/loading";
import { Icon } from "../ui/icon";
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { addDays, formatFullDate, useToday, parseDateKey } from "../../lib/dates";
import { closeJournal, appHref, navigateApp, useAppSearch } from "../../lib/navigation";
import { DayStatus } from "./day-status";
import { readSchedule } from "../../lib/db/food-days.repo";
import { resolveDay } from "../../lib/nutrition/day-status";
import { db } from "../../lib/db";
import { journalOn, removePortion, restorePortion } from "../../lib/db/food.repo";
import { displayAmount, sumPortions } from "../../lib/nutrition/nutrients";
import { sections, startPortion } from "../../lib/nutrition/entry";
import type { TFoodEntry } from "../../lib/nutrition/food.types";
import { MealTemplate } from "../meal-template";
import { FoodLibrary } from "../food-library";
import { Button, SegmentedControl, useToast } from "../ui";
import { FoodLog } from "./food-log";
import { foodJournalClasses as c } from "./food-journal.styles";
import { FoodSummary } from "./food-summary";
import { MealRepeat } from "../meal-repeat";
import { JournalRow } from "./journal-row";

export function FoodJournal() {
  const today = useToday();
  const params = new URLSearchParams(useAppSearch());
  const selected = params.get("date");
  const date = selected && parseDateKey(selected) && selected <= today ? selected : today;
  const rows = useLiveQuery(() => journalOn(date), [date]);
  const schedule = useLiveQuery(readSchedule, []);
  const drafts = useLiveQuery(() => db.portionDrafts.toArray(), []);
  const previous = useLiveQuery(() => journalOn(addDays(date, -1)), [date]);
  const [copy, setCopy] = useState<{ source: TFoodEntry[]; date: string; generation: number } | null>(null);
  const yesterday = (previous ?? []).filter((r) => r.date === addDays(date, -1));
  const generation = schedule?.generation;
  const [picked, setPicked] = useState<TFoodEntry[] | null>(null);
  const section = params.get("meal") ?? "";
  const toast = useToast();
  if (!drafts || !rows || !schedule || !previous || generation === undefined)
    return <Loading label="food journal" />;
  const library = params.has("library");
  const status = resolveDay(date, today, rows.length > 0, schedule);
  const editStatus = () => navigateApp(appHref("/food", { date, log: "status" }), { state: { journal: true } });
  const change = (date: string) => {
    if (parseDateKey(date) && date <= today) navigateApp(appHref("/food", { date }), { replace: true });
  };
  const open = (section: string, entries: TFoodEntry[] | null = null) => {
    setPicked(entries);
    navigateApp(
      appHref("/food", {
        date,
        log: "food",
        meal: section || null,
        entries: entries ? "1" : null,
        entry: entries?.[0]?.revision ? entries[0].id : null,
      }),
      { state: { journal: true } },
    );
  };
  const close = () => {
    setPicked(null);
    closeJournal(() =>
      navigateApp(appHref("/food", { date, library: library ? "1" : null }), { replace: true }),
    );
  };
  const remove = async (row: TFoodEntry) => {
    try {
      const undo = await removePortion(row, generation);
      toast.show({
        message: "Deleted " + row.name,
        action: {
          label: "Undo",
          onAction: async () => {
            if (!(await restorePortion(undo))) toast.show({ message: "Undo is no longer available." });
          },
        },
      });
    } catch {
      toast.show({ message: "Could not delete. Reload and retry." });
    }
  };
  const entry = params.get("entry");
  const restored = drafts.find((d) => d.id === entry);
  const target = restored?.original ?? rows.find((r) => r.id === entry);
  const ordered = [...rows].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const groups = new Set([
    ...sections,
    ...ordered.map((row) => row.section),
    ...yesterday.map((r) => r.section),
  ]);
  return (
    <section className={c.journal}>
      <SegmentedControl
        label="Food views"
        value={library ? "Library" : "Journal"}
        options={["Journal", "Library"].map((value) => ({ value, label: value }))}
        onChange={(value) => {
          setPicked(null);
          navigateApp(appHref("/food", { date, library: value === "Library" ? "1" : null }));
        }}
      />
      {library ? (
        <FoodLibrary
          open={(food) =>
            navigateApp(appHref("/food", { date, library: "1", log: "manage", source: food?.id ?? null }), {
              state: { journal: true },
            })
          }
        />
      ) : (
        <>
          <div className={c.dateBar}>
            <Button variant="quiet" aria-label="Previous day" onClick={() => change(addDays(date, -1))}>
              <Icon name="Left" />
            </Button>
            <label className={c.date}>
              {date === today ? "Today" : formatFullDate(date)}
              <Icon name="Down" />
              <input
                aria-label="Journal date"
                className={c.dateInput}
                type="date"
                onClick={(event) => {
                  try {
                    event.currentTarget.showPicker?.();
                  } catch {
                    event.currentTarget.focus();
                  }
                }}
                max={today}
                value={date}
                onChange={(event) => change(event.target.value)}
              />
            </label>
            <button type="button" className={c.dayStatus} onClick={editStatus} aria-haspopup="dialog">
              <span
                className={
                  status === "Not tracking" ? c.paused : status === "Incomplete" ? c.partial : c.pill
                }
              >
                {status} <Icon name="Down" />
              </span>
            </button>
            {date !== today && (
              <Button
                variant="quiet"
                className={c.today}
                aria-label="Go to today"
                onClick={() => change(today)}
              >
                Today
              </Button>
            )}
            <Button
              variant="quiet"
              disabled={date >= today}
              aria-label="Next day"
              onClick={() => change(addDays(date, 1))}
            >
              <Icon name="Right" />
            </Button>
          </div>
          {params.get("log") === "status" && (
            <DayStatus key={"status-" + date} date={date} schedule={schedule} close={close} />
          )}
          <FoodSummary
            key={date}
            date={date}
            log={() => open("")}
            schedule={schedule}
            editStatus={editStatus}
          />
          {drafts.map((draft) => (
            <Button key={draft.id} variant="soft" onClick={() => open(draft.section, [draft.original])}>
              Resume {draft.original.name} · {formatFullDate(draft.original.date)}
            </Button>
          ))}
          <div className={c.meals}>
            {[...groups].map((name) => {
              const items = ordered.filter((row) => row.section === name);
              const prior = yesterday
                .filter((r) => r.section === name)
                .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
              return (
                <section key={name} className={items.length ? c.mealPanel : c.emptyMeal}>
                  <div className={c.mealHeader}>
                    <h3 className={c.mealName}>{name}</h3>
                    {items.length > 0 && (
                      <span className={c.subtotal}>
                        {displayAmount(sumPortions(items).kcal, 0)} kcal ·{" "}
                        {displayAmount(sumPortions(items).protein)} g P
                      </span>
                    )}
                    {items.length > 0 && (
                      <details className={c.menu}>
                        <summary className={c.actions} aria-label={name + " actions"}>
                          <Icon name="More" />
                        </summary>
                        <div className={c.menuBody}>
                          <Button
                            variant="quiet"
                            onClick={() => {
                              setPicked(items);
                              navigateApp(appHref("/food", { date, log: "template" }), {
                                state: { journal: true },
                              });
                            }}
                          >
                            Save as template
                          </Button>
                          <Button
                            variant="quiet"
                            onClick={() => open(name, startPortion(items, today, name))}
                          >
                            Repeat {name}
                          </Button>
                        </div>
                      </details>
                    )}
                    <button className={c.plus} aria-label={"Add to " + name} onClick={() => open(name)}>
                      <Icon name="Plus" />
                    </button>
                  </div>
                  {!items.length && prior.length > 0 && (
                    <Button
                      variant="outline"
                      className={c.repeat}
                      onClick={() => setCopy({ source: prior, date, generation })}
                    >
                      Repeat yesterday’s {name.toLowerCase()}
                    </Button>
                  )}
                  {items.map((row) => {
                    const meal = row.batch ? items.filter((item) => item.batch === row.batch) : [];
                    return (
                      <JournalRow
                        key={row.id}
                        row={row}
                        edit={() => open(name, [row])}
                        repeat={() => open(name, startPortion([row], today, name))}
                        group={
                          meal.length > 1 && meal[0].id === row.id
                            ? () => open(name, startPortion(meal, today, name))
                            : undefined
                        }
                        remove={() => void remove(row)}
                      />
                    );
                  })}
                </section>
              );
            })}
          </div>
          <Button variant="quiet" onClick={() => open("")}>
            Add food
          </Button>
        </>
      )}
      {copy && <MealRepeat {...copy} close={() => setCopy(null)} />}
      {params.get("log") === "template" && picked?.length ? (
        <MealTemplate items={picked} generation={generation} close={close} />
      ) : null}
      {(params.get("log") === "food" || params.get("log") === "manage") && (
        <FoodLog
          key={date + entry + generation}
          restored={restored}
          today={today}
          date={date}
          section={section}
          remove={async (row) => {
            await remove(row);
            close();
          }}
          initial={target ? [target] : params.has("entries") ? picked : null}
          library={params.get("log") === "manage"}
          source={params.get("source") ?? undefined}
          close={close}
        />
      )}
    </section>
  );
}
