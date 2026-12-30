import type { TFood, TFoodEntry } from "./food.types";
export const filters = ["All", "Products", "Dishes", "Templates"] as const;
export type TFilter = (typeof filters)[number];
export type TSort = "Most used" | "Recent" | "Alphabetical";
export const category = {
  product: "Products",
  manual: "Dishes",
  recipe: "Dishes",
  meal: "Templates",
} as const;
export function foodUsage(logs: TFoodEntry[]) {
  const usage = new Map<string, { count: number; last: string }>();
  const groups = new Set<string>();
  function record(id: string, date: string) {
    const row = usage.get(id) ?? { count: 0, last: "" };
    row.count++;
    if (row.last < date) row.last = date;
    usage.set(id, row);
  }
  for (const entry of logs) {
    const stamp = entry.date + entry.createdAt;
    record(entry.ref, stamp);
    if (entry.templateId && entry.batch && !groups.has(entry.batch)) {
      record(entry.templateId, stamp);
      groups.add(entry.batch);
    }
  }
  return usage;
}

export function rankFoods(
  foods: TFood[],
  logs: TFoodEntry[],
  query = "",
  filter: TFilter = "All",
  sort: TSort = "Most used",
  archived = false,
) {
  const usage = foodUsage(logs);
  const normalize = (text: string) => text.toLowerCase().trim().replace(/\s+/gu, " ");
  const words = normalize(query).split(" ");
  return [...new Map(foods.map((f) => [f.id, f])).values()]
    .filter((f) => {
      if (archived !== f.archived || (filter !== "All" && category[f.kind] !== filter)) return false;
      const name = normalize(f.name + " " + f.brand);
      return words.every((w) => name.includes(w));
    })
    .sort((a, b) => {
      const x = usage.get(a.id),
        y = usage.get(b.id);
      const count = (y?.count ?? 0) - (x?.count ?? 0);
      const last = (y?.last ?? "").localeCompare(x?.last ?? "");
      const ranked = sort === "Alphabetical" ? 0 : sort === "Recent" ? last || count : count || last;
      return (
        Number(!!b.pinned) - Number(!!a.pinned) ||
        ranked ||
        a.name.localeCompare(b.name, "en") ||
        a.id.localeCompare(b.id)
      );
    });
}
