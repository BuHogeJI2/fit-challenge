import { Icon } from "../ui/icon";
import { formatFullDate, getDateKey } from "../../lib/dates";
import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { db } from "../../lib/db";
import { ChangedPortions } from "./correction";
import { listCorrections, undoCorrection } from "../../lib/db/corrections.repo";
import { displayAmount, nutrientKeys } from "../../lib/nutrition/nutrients";
import { servingText, foodTitle, servingSummary } from "../../lib/nutrition/serving";

import { Button } from "../ui";
import { foodJournalClasses as c } from "../food-journal/food-journal.styles";
import type { IDetails } from "./food-details.types";

export function FoodDetails({
  food,
  foods,
  edit,
  add,
  archive,
  pin,
  duplicate,
  back,
  generation,
  notice: initial,
}: IDetails) {
  const [notice, notify] = useState(initial);
  const logs = useLiveQuery(() => db.foodLog.where("ref").equals(food.id).toArray(), [food.id]);
  const changes = useLiveQuery(() => listCorrections(food.id), [food.id]);
  const summary = servingSummary(food, foods);
  const basis = food.basis ?? "g";

  async function undo(id: string) {
    try {
      notify(
        (await undoCorrection(id, generation))
          ? "Previous values restored."
          : "Entries changed. Undo unavailable.",
      );
    } catch {
      notify("Could not undo. Try again.");
    }
  }
  return (
    <div className={c.stack}>
      <div className={c.row}>
        <Button variant="quiet" onClick={back}>
          <Icon name="Left" /> Back
        </Button>
        {!food.archived && (
          <Button
            aria-label="Favorite"
            aria-pressed={!!food.pinned}
            variant="quiet"
            onClick={() => pin(food)}
          >
            <Icon name="Star" filled={!!food.pinned} />
          </Button>
        )}
        <details className={c.menu}>
          <summary className={c.actions} aria-label="More actions">
            <Icon name="More" />
          </summary>
          <div className={c.menuBody}>
            <Button variant="quiet" onClick={() => duplicate(food)}>
              Duplicate
            </Button>
            <Button variant="quiet" onClick={() => archive(food)}>
              {food.archived ? "Restore" : "Archive"}
            </Button>
          </div>
        </details>
      </div>
      {notice && <p role="status">{notice}</p>}
      {changes?.map((change, index) => (
        <details key={change.id} className={c.panel} open={index === 0 && !change.undone}>
          <summary className={c.history}>
            <small>
              Saved {formatFullDate(getDateKey(new Date(change.createdAt)))} · {change.after.foodLog.length}{" "}
              {change.after.foodLog.length === 1 ? "entry" : "entries"}
            </small>
          </summary>
          {change.undone ? (
            "Reverted"
          ) : (
            <Button size="sm" variant="outline" onClick={() => void undo(change.id)}>
              Undo
            </Button>
          )}
          {[...new Set(change.before.foodLog.map((r) => r.date))]
            .sort()
            .reverse()
            .map((date) => (
              <div className={c.ingredient} key={date}>
                <a className={c.line} href={"#/food?date=" + date}>
                  {formatFullDate(date)} <Icon name="Right" />
                </a>
                <ChangedPortions impact={change} date={date} />
              </div>
            ))}
        </details>
      ))}
      <section className={c.panel}>
        <h3 className={c.title}>
          {food.name} {food.brand}
        </h3>
        <span className={c.small}>
          {foodTitle(food)}
          {food.kind === "manual" ? " · Known nutrition" : food.kind === "recipe" ? " · Ingredients" : ""}
          {food.kind !== "meal" && " · per 100 " + basis}
        </span>
        {food.kind !== "meal" && (
          <>
            <strong className={c.value}>{displayAmount(food.nutrients.kcal)} kcal</strong>
            <div className={c.row}>
              {nutrientKeys.slice(1).map((k) => (
                <span key={k}>
                  {k} <strong>{displayAmount(food.nutrients[k])} g</strong>
                </span>
              ))}
            </div>
          </>
        )}
        {food.ingredients.map((p, i) => (
          <div className={c.row} key={i}>
            {foods.find((f) => f.id === p.ref)?.name ?? "Unavailable"}
            <strong>{servingText(p)}</strong>
          </div>
        ))}
        {food.yieldGrams && <p>Cooked yield · {food.yieldGrams} g</p>}
      </section>
      <div className={c.panel}>
        {(food.usual || food.kind === "meal") && (
          <div className={c.row}>
            Usual portion <strong>{summary.amount}</strong>
            <span>
              {displayAmount(summary.kcal)} kcal · {displayAmount(summary.protein)} g protein
            </span>
          </div>
        )}
        <details>
          <summary className={c.section}>Used in journal · {logs?.length ?? 0}</summary>
          {logs?.map((row) => (
            <a key={row.id} className={c.line} href={"#/food?date=" + row.date}>
              {formatFullDate(row.date)} · {row.section} · {servingText(row)}
            </a>
          ))}
        </details>
      </div>
      {!food.archived && <Button onClick={() => add(food)}>Add to meal</Button>}
      <Button variant="outline" onClick={() => edit(food)}>
        Edit
      </Button>
    </div>
  );
}
