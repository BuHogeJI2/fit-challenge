import { Icon } from "../ui/icon";
import { formatFullDate } from "../../lib/dates";
import { useState, useRef, useLayoutEffect } from "react";
import { pickerOrder } from "../../lib/nutrition/suggestions";
import { servingSummary } from "../../lib/nutrition/serving";
import { displayAmount } from "../../lib/nutrition/nutrients";
import { sections } from "../../lib/nutrition/entry";
import { Button, Field } from "../ui";
import { foodJournalClasses as c } from "../food-journal/food-journal.styles";
import type { IPickerProps } from "./food-picker.types";

export function FoodPicker({
  date,
  today,
  checked,
  foods,
  logs,
  query,
  search,
  busy,
  meal,
  choose,
  select,
  browse,
  create,
}: IPickerProps) {
  const [limit, more] = useState(12);
  const [order] = useState(() => pickerOrder(foods, logs, meal));
  const list = useRef<HTMLDivElement>(null);
  const position = useRef(0);
  const [searchLimit, showMore] = useState(12);
  const byId = new Map(foods.filter((f) => !f.archived).map((f) => [f.id, f]));
  const words = query.toLowerCase().trim().split(/\s+/);
  const known = new Set(order.map(({ id }) => id));
  const created = [...byId.keys()].filter((id) => !known.has(id)).map((id) => ({ id, group: "Other foods" }));
  const matches = [...order, ...created].filter(({ id }) => {
    const f = byId.get(id);
    return f && words.every((w) => (f.name + " " + f.brand).toLowerCase().includes(w));
  });
  const visible = matches.slice(0, query ? searchLimit : limit);
  useLayoutEffect(() => {
    if (list.current) list.current.scrollTop = query ? 0 : position.current;
  }, [query]);

  return (
    <div className={c.picker}>
      {date !== today && <strong className={c.small}>{formatFullDate(date)}</strong>}
      {!meal && (
        <label>
          Meal
          <select className={c.selector} value="" onChange={(e) => choose(e.target.value)}>
            <option value="" disabled>
              Choose meal
            </option>
            {[...new Set([...sections, ...logs.map((l) => l.section)])].map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
      )}
      <div className={c.search}>
        <Field
          placeholder="Search foods and templates"
          label="Search foods and templates"
          type="search"
          value={query}
          onChange={(e) => {
            if (!query) position.current = list.current?.scrollTop ?? 0;
            search(e.target.value);
            showMore(12);
          }}
        />
        <Icon name="Search" className={c.searchIcon} />
      </div>
      <div ref={list} className={c.catalog}>
        {!visible.length && (
          <p className={c.small}>{query ? "No matches." : "Create your first product or dish."}</p>
        )}
        {[...new Set(visible.map((f) => f.group))].map((group) => {
          const items = visible.filter((f) => f.group === group);
          if (!items.length) return null;
          return (
            <section key={group}>
              <h3 className={c.section}>{group}</h3>
              {items.map(({ id }) => {
                const item = byId.get(id)!;
                const { amount, kcal, protein } = servingSummary(item, foods);
                return (
                  <div key={item.id} className={c.row}>
                    <button className={c.pick} disabled={busy} onClick={() => select(item, false)}>
                      <span>
                        <strong>{item.name}</strong> {item.brand}
                        <span className={c.detail}>
                          {amount} · {displayAmount(kcal)} kcal · {displayAmount(protein)} g protein
                        </span>
                      </span>
                    </button>
                    <Button
                      variant="soft"
                      className={c.addTarget}
                      aria-label={"Add " + item.name + " usual portion"}
                      aria-disabled={busy}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        if (!busy) select(item, true);
                      }}
                    >
                      <Icon name={checked === item.id ? "Check" : "Plus"} />
                    </Button>
                  </div>
                );
              })}
            </section>
          );
        })}
        {visible.length < matches.length && (
          <Button variant="quiet" onClick={() => (query ? showMore(searchLimit + 12) : more(limit + 12))}>
            Show more
          </Button>
        )}
      </div>
      <div className={c.pickerActions}>
        <Button variant="quiet" onClick={browse}>
          Browse library
        </Button>
        <Button variant="outline" onClick={create}>
          Create food
        </Button>
      </div>
    </div>
  );
}
