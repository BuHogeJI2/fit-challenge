import { MacroShares } from "../food-journal";
import { displayAmount } from "../../lib/nutrition/nutrients";
import type { ICoverageProps } from "./insights.types";
import { insightsClasses as c } from "./insights.styles";

export function RecordedTotals({ report }: Pick<ICoverageProps, "report">) {
  const { days, totals, shares, contributions, recordedKcal, recordedProtein } = report;
  return (
    <details>
      <summary className={c.summary}>All logged totals and shares</summary>
      <div className={c.stack}>
        <p className={c.small}>
          {days.length} {days.length === 1 ? "date" : "dates"} with food, including paused dates
        </p>
        <div className={c.row}>
          <strong className={c.title}>{displayAmount(recordedKcal)} kcal</strong>
          <strong>{displayAmount(recordedProtein)} g protein</strong>
        </div>
        <span>
          {displayAmount(totals.carbs)} g carbs · {displayAmount(totals.fat)} g fat
        </span>
        {Object.values(totals).includes(null) && (
          <span className={c.small}>Partial totals · missing labels</span>
        )}
        {contributions.map(({ status, kcal }) => (
          <div key={status} className={c.measure}>
            <span>{status === "Included" ? "Full days" : status}</span>
            <strong>{displayAmount(kcal)} kcal</strong>
          </div>
        ))}
        <MacroShares ring shares={shares} kcal={totals.kcal} />
        <p className={c.small}>
          Paused amounts count towards totals. Both averages and goal counts exclude them.
        </p>
      </div>
    </details>
  );
}
