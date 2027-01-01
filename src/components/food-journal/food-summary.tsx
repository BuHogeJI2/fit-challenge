import { formatFullDate } from "../../lib/dates";
import { Loading } from "../ui/loading";
import { PausedToday } from "./paused-today";
import { knownAmount, dayMode } from "../../lib/nutrition/day-status";
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { getSettings } from "../../lib/db";
import { journalOn } from "../../lib/db/food.repo";
import { dailyNutrition, displayAmount } from "../../lib/nutrition/nutrients";
import { Button, Sheet } from "../ui";
import { foodJournalClasses as c } from "./food-journal.styles";
import type { IFoodSummaryProps } from "./food-journal.types";

export function FoodSummary(props: IFoodSummaryProps) {
  const { date, log, compact = false, schedule, editStatus } = props;
  const rows = useLiveQuery(() => journalOn(date), [date]);
  const settings = useLiveQuery(getSettings, []);
  const [info, show] = useState(false);
  if (!rows || !settings) return <Loading label="nutrition" compact />;
  const mode = dayMode(date, schedule);
  const paused = mode === "Not tracking";
  const goal = paused ? null : settings.proteinGoal;
  const { values, remaining, shares } = dailyNutrition(rows, goal);
  const reading = (key: "kcal" | "protein") => {
    const value = values[key] ?? knownAmount(rows, key);
    return displayAmount(value, key === "kcal" ? 0 : 1) + (value !== null && values[key] === null ? "*" : "");
  };
  if (compact && paused)
    return (
      <PausedToday {...props}>
        {rows.length > 0 && (
          <>
            <div className={c.row}>
              <div>
                <p className={c.detail}>Recorded calories</p>
                <strong className={c.metric}>{reading("kcal")} kcal</strong>
              </div>
              <div className={c.right}>
                <p className={c.detail}>Protein</p>
                <strong className={c.metric}>{reading("protein")} g</strong>
              </div>
            </div>
            <span className={c.small}>Recorded so far · Excluded from averages</span>
          </>
        )}
      </PausedToday>
    );

  return (
    <section className={c.panel}>
      {!compact && mode !== "Automatic" && (
        <div className={c.notice}>
          <div className={c.row}>
            <strong>{paused ? "Ⅱ Tracking paused" : "ⓘ Partial food log"}</strong>
            <Button variant="quiet" onClick={editStatus}>
              Edit status
            </Button>
          </div>
          <span className={c.small}>
            {paused ? "Excluded from both averages." : "Excluded from Full days averages."}
          </span>
        </div>
      )}
      {compact && (
        <div className={c.row}>
          <h2 className={c.title}>Nutrition</h2>
          <Button variant="quiet" size="sm" onClick={log}>
            {rows.length ? "Log food" : "Add food"}
          </Button>
        </div>
      )}
      {!rows.length ? (
        <p className={c.small}>No food logged{goal ? " · Protein goal " + goal + " g" : ""}</p>
      ) : (
        <>
          <div className={c.row}>
            <div>
              <span className={c.detail}>{paused ? "Recorded calories" : "Calories"}</span>
              <strong className={c.metric}>{reading("kcal")} kcal</strong>
            </div>
            <div className={c.right}>
              <span className={c.detail}>Protein</span>
              <strong className={c.total}>
                {reading("protein")}
                {goal ? " / " + goal : ""} g
              </strong>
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
          {Object.values(values).includes(null) && <p className={c.small}>* Partial total · — unknown</p>}
          {!compact && (
            <>
              <button
                type="button"
                className={c.macroAction}
                aria-label="How macro energy is calculated"
                aria-haspopup="dialog"
                onClick={() => show(true)}
              >
                {shares && <MacroBar shares={shares} />}
                <span className={c.row}>
                  <span className={c.proteinLabel}>P {reading("protein")} g</span>
                  <span className={c.carbsLabel}>C {displayAmount(values.carbs)} g</span>
                  <span className={c.fatLabel}>F {displayAmount(values.fat)} g</span>
                  <span aria-hidden>ⓘ</span>
                </span>
              </button>
              <Sheet open={info} title="Macro energy" onClose={() => show(false)}>
                <div className={c.row}>
                  <strong>{formatFullDate(date)}</strong>
                  <strong>{reading("kcal")} kcal</strong>
                </div>
                {shares ? (
                  <MacroBar shares={shares} />
                ) : (
                  <p>
                    {[values.protein, values.carbs, values.fat].includes(null)
                      ? "The split needs all three macros. Missing amounts are shown as —."
                      : "The split is unavailable because macro energy is zero."}
                  </p>
                )}
                <div>
                  {(["protein", "carbs", "fat"] as const).map((key, index) => (
                    <div className={c.macroRow} key={key}>
                      <span className={[c.proteinLabel, c.carbsLabel, c.fatLabel][index]}>
                        {["Protein", "Carbs", "Fat"][index]}
                      </span>
                      <span>{displayAmount(values[key])} g</span>
                      <strong>{shares ? displayAmount(shares[key]) + "%" : "—"}</strong>
                    </div>
                  ))}
                </div>
                <div className={c.ingredient}>
                  <strong>How the split is calculated</strong>
                  <p className={c.small}>
                    Protein and carbs supply 4 kcal/g each, fat 9 kcal/g. Percentages use their combined
                    energy. Daily calories use food labels.
                  </p>
                </div>
                <Button variant="outline" onClick={() => show(false)}>
                  Done
                </Button>
              </Sheet>
            </>
          )}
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
        <MacroBar shares={shares} />
      )}
      <div className={c.row}>
        <span className={c.proteinLabel}>Protein {displayAmount(shares.protein)}%</span>
        <span className={c.carbsLabel}>Carbs {displayAmount(shares.carbs)}%</span>
        <span className={c.fatLabel}>Fat {displayAmount(shares.fat)}%</span>
      </div>
      <details open={!ring} className={c.small}>
        <summary className={c.info}>How macro energy is calculated</summary>
        Protein and carbs supply 4 kcal/g each, fat 9 kcal/g. Shares use these values (
        {displayAmount(shares.energy)} kcal). Totals use label energy ({displayAmount(kcal)} kcal).
      </details>
    </div>
  );
}

function MacroBar({ shares }: { shares: NonNullable<ReturnType<typeof dailyNutrition>["shares"]> }) {
  return (
    <svg viewBox="0 0 100 3" role="img" aria-label="Macro energy shares" className={c.track}>
      <rect width={shares.protein} height={3} className={c.protein} />
      <rect x={shares.protein} width={shares.carbs} height={3} className={c.carbs} />
      <rect x={shares.protein + shares.carbs} width={shares.fat} height={3} className={c.fat} />
    </svg>
  );
}
