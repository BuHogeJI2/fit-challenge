import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, getDataGeneration } from "../../lib/db";
import { listFoods, saveFood } from "../../lib/db/food.repo";
import type { TFood } from "../../lib/nutrition/food.types";
import { filters, foodUsage, rankFoods, type TFilter, type TSort } from "../../lib/nutrition/library";
import { servingSummary, foodTitle } from "../../lib/nutrition/serving";
import { displayAmount } from "../../lib/nutrition/nutrients";
import { Field, Button, SegmentedControl } from "../ui";
import { foodJournalClasses as c } from "../food-journal/food-journal.styles";
import { libraryClasses as s } from "./food-library.styles";
import type { ILibraryProps } from "./food-library.types";

export function FoodLibrary({ open }: ILibraryProps) {
  const [query, search] = useState("");
  const [filter, select] = useState<TFilter>("All");
  const [sort, order] = useState<TSort>("Most used");
  const [limit, more] = useState(12);
  const [archive, toggle] = useState(false);
  const [error, fail] = useState("");
  const foods = useLiveQuery(listFoods, []);
  const logs = useLiveQuery(() => db.foodLog.toArray(), []);
  const generation = useLiveQuery(getDataGeneration, []);
  if (!foods || !logs || generation === undefined) return <p role="status">Loading foods…</p>;
  const matches = rankFoods(foods, logs, query, filter, sort, archive);
  const visible = matches.slice(0, limit);
  const used = foodUsage(logs);
  const titleOf = (f: TFood) =>
    archive
      ? "Archived"
      : f.pinned
        ? "Favorites"
        : sort === "Alphabetical"
          ? "All foods"
          : !used.has(f.id)
            ? "Other foods"
            : sort;
  const groups = [...new Set(visible.map(titleOf))];

  async function pin(food: TFood, version: number) {
    fail("");
    try {
      await saveFood({ ...food, pinned: !food.pinned }, version);
    } catch {
      fail("Could not save favorite. Try again.");
    }
  }
  function tile(food: TFood) {
    const portion = servingSummary(food, foods!);
    const perLabel = food.kind !== "meal" && !food.usual;
    const values = perLabel ? food.nutrients : portion;
    const title = food.name + " " + food.brand;
    const path =
      food.kind === "product"
        ? "M7 3h10v5l2 4v9H5v-9l2-4zM7 8h10M5 13h14"
        : food.kind === "meal"
          ? "M4 3h16v18H4zM8 8h8M8 12h8M8 16h6"
          : "M2 10h20l-5 9H7zM8 7V3m4 4V2m4 5V3";
    return (
      <div key={food.id} className={s.tile}>
        <button
          className={s.button}
          aria-label={title + " · " + foodTitle(food) + " · " + portion.amount}
          onClick={() => open(food)}
        >
          <span className={s.type}>
            <svg className={s.icon} viewBox="0 0 24 24" strokeWidth="1.7" aria-hidden>
              <path d={path} />
            </svg>
            {foodTitle(food)}
          </span>
          <span className={s.name}>{title}</span>
          <span className={s.metrics}>
            <strong className={s.energy}>{displayAmount(values.kcal, 0)} kcal</strong>
            {perLabel ? "per 100 " + (food.basis ?? "g") : portion.amount.split(" · ")[0]}
          </span>
          <span className={s.protein}>{displayAmount(values.protein)} g protein</span>
        </button>
        {!archive && (
          <button
            className={s.star}
            aria-pressed={!!food.pinned}
            aria-label={"Favorite " + title}
            onClick={() => void pin(food, generation!)}
          >
            {food.pinned ? "★" : "☆"}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={c.stack}>
      <div className={c.search}>
        <Field
          placeholder="Search all foods"
          type="search"
          label="Search all foods"
          value={query}
          onChange={(e) => {
            search(e.target.value);
            more(12);
          }}
        />
        <svg aria-hidden className={c.searchIcon} viewBox="0 0 24 24" strokeWidth="2">
          <circle cx="10" cy="10" r="7" />
          <path d="m15 15 6 6" />
        </svg>
      </div>
      <SegmentedControl
        label="Food type"
        className={s.filters}
        value={filter}
        options={filters.map((value) => ({ value, label: value }))}
        onChange={(v) => {
          select(v);
          more(12);
        }}
      />
      <div className={c.row}>
        <h2 className={c.title}>{groups[0] ?? "Foods"}</h2>
        <select
          aria-label="Sort foods"
          className={s.sort}
          value={sort}
          onChange={(e) => order(e.target.value as TSort)}
        >
          {["Most used", "Recent", "Alphabetical"].map((name) => (
            <option key={name} value={name}>
              Sort · {name}
            </option>
          ))}
        </select>
      </div>
      {error && <p role="alert">{error}</p>}
      {!visible.length && (
        <p>
          {query || filter !== "All" || archive
            ? "No matching foods."
            : "Create your first product or dish with +."}
        </p>
      )}
      {groups.map((group, index) => (
        <section key={group} className={c.stack}>
          {index > 0 && <h2 className={c.title}>{group}</h2>}
          <div className={s.grid}>{visible.filter((f) => titleOf(f) === group).map(tile)}</div>
        </section>
      ))}
      {limit < matches.length && (
        <Button variant="quiet" onClick={() => more(limit + 12)}>
          Show more
        </Button>
      )}
      <Button
        variant="quiet"
        onClick={() => {
          toggle(!archive);
          more(12);
        }}
      >
        {archive ? "Active foods" : "Archived foods"}
      </Button>
    </div>
  );
}
