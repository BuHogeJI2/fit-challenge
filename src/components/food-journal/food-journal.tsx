import { servingText } from "../../lib/nutrition/serving";
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { addDays, formatFullDate, useToday, parseDateKey } from "../../lib/dates";
import { closeJournal, appHref, navigateApp, useAppSearch } from "../../lib/navigation";
import { getSettings, getDataGeneration } from "../../lib/db";
import { journalOn, removePortion, restorePortion } from "../../lib/db/food.repo";
import { dailyNutrition, displayAmount, sumPortions } from "../../lib/nutrition/nutrients";
import { sections, startPortion } from "../../lib/nutrition/entry";
import type { TFoodEntry } from "../../lib/nutrition/food.types";
import { MealTemplate } from "../meal-template";
import { FoodLibrary } from "../food-library";
import { Button, SegmentedControl, useToast } from "../ui";
import { FoodLog } from "./food-log";
import { foodJournalClasses as c } from "./food-journal.styles";
import type { IFoodSummaryProps } from "./food-journal.types";

export function FoodSummary({ date, log, compact = false }: IFoodSummaryProps) {
  const rows = useLiveQuery(() => journalOn(date), [date]);
  const settings = useLiveQuery(getSettings, []);
  if (!rows || !settings) return <p role="status">Loading nutrition…</p>;
  const goal = settings.proteinGoal;
  const { values, remaining, shares } = dailyNutrition(rows, goal);
  return (
    <section className={c.panel}>
      <div className={c.row}>
        <div>
          <h2 className={c.title}>{compact ? "Nutrition" : "Recorded energy"}</h2>
          {!compact && !!rows.length && (
            <strong className={c.value}>{displayAmount(values.kcal, 0)} kcal</strong>
          )}
        </div>
        {compact && (
          <Button variant="quiet" size="sm" onClick={log}>
            {rows.length ? "+ Log food" : "Add food"}
          </Button>
        )}
      </div>
      {!rows.length ? (
        <p className={c.small}>No food logged{goal ? " · Protein goal " + goal + " g" : ""}</p>
      ) : (
        <>
          <div className={c.row}>
            {compact ? (
              <div>
                <strong className={c.total}>{displayAmount(values.kcal, 0)} kcal</strong>
                <span className={c.detail}>Logged</span>
              </div>
            ) : (
              <strong>Protein</strong>
            )}
            <div>
              <strong className={compact ? c.total : undefined}>
                {displayAmount(values.protein)}
                {goal ? " / " + goal : ""} g
              </strong>
              {compact && <span className={c.detail}>Protein</span>}
            </div>
          </div>
          {goal && remaining !== null && (
            <>
              <progress
                className={c.progress}
                max={goal}
                value={Math.min(goal, values.protein!)}
                aria-label="Protein recorded"
              />
              <p className={c.small}>{displayAmount(remaining)} g remaining</p>
            </>
          )}
          {!compact && (
            <p className={c.small}>
              {displayAmount(values.carbs)} g carbs · {displayAmount(values.fat)} g fat
            </p>
          )}
          {Object.values(values).includes(null) && (
            <p className={c.small}>Partial log · — missing label values</p>
          )}
          {!compact && <MacroShares shares={shares} kcal={values.kcal} />}
        </>
      )}
    </section>
  );
}

export function MacroShares({
  shares,
  kcal,
  ring = false,
}: Pick<ReturnType<typeof dailyNutrition>, "shares"> & { kcal: number | null; ring?: boolean }) {
  if (!shares) return <p className={c.small}>Shares need all three macros and positive macro energy.</p>;
  return (
    <div className={c.stack}>
      {ring ? (
        <div className={c.ring}>
          <svg viewBox="0 0 100 100" className={c.ringPlot} role="img" aria-label="Macro energy shares">
            {[shares.protein, shares.carbs, shares.fat].map((share, i) => (
              <circle
                key={i}
                pathLength="100"
                cx="50"
                cy="50"
                r="42"
                strokeWidth="12"
                strokeDasharray={share + " " + (100 - share)}
                strokeDashoffset={i === 0 ? 0 : i === 1 ? -shares.protein : -shares.protein - shares.carbs}
                className={[c.proteinArc, c.carbsArc, c.fatArc][i]}
              />
            ))}
          </svg>
          <strong className={c.center}>
            {displayAmount(kcal, 0)}
            <span className={c.small}>kcal</span>
          </strong>
        </div>
      ) : (
        <svg viewBox="0 0 100 3" role="img" aria-label="Macro energy shares" className={c.track}>
          <rect width={shares.protein} height={3} className={c.protein} />
          <rect x={shares.protein} width={shares.carbs} height={3} className={c.carbs} />
          <rect x={shares.protein + shares.carbs} width={shares.fat} height={3} className={c.fat} />
        </svg>
      )}
      <div className={c.row}>
        <span className={c.proteinLabel}>Protein {displayAmount(shares.protein)}%</span>
        <span className={c.carbsLabel}>Carbs {displayAmount(shares.carbs)}%</span>
        <span className={c.fatLabel}>Fat {displayAmount(shares.fat)}%</span>
      </div>
      <details className={c.small}>
        <summary className={c.info}>How macro energy is calculated</summary>
        Protein and carbs supply 4 kcal/g each, fat 9 kcal/g. Shares use these values (
        {displayAmount(shares.energy)} kcal). Totals use label energy ({displayAmount(kcal)} kcal).
      </details>
    </div>
  );
}

export function FoodJournal() {
  const today = useToday();
  const params = new URLSearchParams(useAppSearch());
  const selected = params.get("date");
  const date = selected && parseDateKey(selected) && selected <= today ? selected : today;
  const rows = useLiveQuery(() => journalOn(date), [date]);
  const generation = useLiveQuery(getDataGeneration, []);
  const [picked, setPicked] = useState<TFoodEntry[] | null>(null);
  const section = params.get("meal") ?? "";
  const toast = useToast();
  if (!rows || generation === undefined) return <p>Loading food…</p>;
  const library = params.has("library");
  const change = (date: string) => {
    if (parseDateKey(date) && date <= today) navigateApp(appHref("/food", { date }), { replace: true });
  };
  const open = (section: string, entries: TFoodEntry[] | null = null) => {
    setPicked(entries);
    navigateApp(
      appHref("/food", { date, log: "food", meal: section || null, entries: entries ? "1" : null }),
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
  const ordered = [...rows].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const groups = new Set([...sections, ...ordered.map((row) => row.section)]);
  return (
    <section className={c.stack}>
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
              ‹
            </Button>
            <label className={c.date}>
              {date === today ? "Today" : formatFullDate(date)}
              {" ▾"}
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
            <Button
              variant="quiet"
              disabled={date >= today}
              aria-label="Next day"
              onClick={() => change(addDays(date, 1))}
            >
              ›
            </Button>
          </div>
          {date !== today && (
            <Button variant="quiet" onClick={() => change(today)}>
              Go to today
            </Button>
          )}
          <FoodSummary date={date} log={() => open("")} />
          <div className={c.row}>
            <h2 className={c.title}>{date === today ? "Meals today" : "Meals"}</h2>
            <Button size="sm" variant="quiet" onClick={() => open("")}>
              + Add food
            </Button>
          </div>
          <div className={c.stack}>
            {[...groups].map((name) => {
              const items = ordered.filter((row) => row.section === name);
              return (
                <section key={name} className={items.length ? c.panel : c.stack}>
                  <div className={c.row}>
                    <h3 className={c.title}>{name}</h3>
                    {items.length > 0 && (
                      <details>
                        <summary className={c.actions} aria-label={name + " actions"}>
                          •••
                        </summary>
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
                        <Button variant="quiet" onClick={() => open(name, startPortion(items, today, name))}>
                          Repeat {name}
                        </Button>
                      </details>
                    )}
                    {items.length > 0 && (
                      <strong>
                        {displayAmount(sumPortions(items).kcal, 0)} kcal{" "}
                        <span className={c.small}>
                          · {displayAmount(sumPortions(items).protein)} g protein
                        </span>
                      </strong>
                    )}
                    <Button variant="quiet" aria-label={"Add to " + name} onClick={() => open(name)}>
                      ＋
                    </Button>
                  </div>
                  {items.map((row) => {
                    const meal = row.batch ? items.filter((item) => item.batch === row.batch) : [];
                    return (
                      <div className={c.meal} key={row.id}>
                        <button className={c.portion} onClick={() => open(name, [row])}>
                          <span>
                            <strong>{row.name}</strong>
                            <span className={c.detail}>
                              {servingText(row)} · {displayAmount(sumPortions([row]).protein)} g protein
                            </span>
                          </span>
                          <span>{displayAmount(sumPortions([row]).kcal)} kcal ›</span>
                        </button>
                        <details>
                          <summary aria-label={"Actions for " + row.name} className={c.actions}>
                            •••
                          </summary>
                          <Button
                            variant="quiet"
                            size="sm"
                            onClick={() => open(name, startPortion([row], today, name))}
                          >
                            Repeat
                          </Button>
                          {meal.length > 1 && meal[0].id === row.id && (
                            <Button
                              variant="quiet"
                              size="sm"
                              onClick={() => open(name, startPortion(meal, today, name))}
                            >
                              Repeat meal
                            </Button>
                          )}
                          <Button variant="quiet" size="sm" onClick={() => void remove(row)}>
                            Delete
                          </Button>
                        </details>
                      </div>
                    );
                  })}
                </section>
              );
            })}
          </div>
        </>
      )}
      {params.get("log") === "template" && picked?.length ? (
        <MealTemplate items={picked} generation={generation} close={close} />
      ) : null}
      {(params.get("log") === "food" || params.get("log") === "manage") && (
        <FoodLog
          key={date}
          today={today}
          date={date}
          section={section}
          initial={params.has("entries") ? picked : null}
          library={params.get("log") === "manage"}
          source={params.get("source") ?? undefined}
          close={close}
        />
      )}
    </section>
  );
}
