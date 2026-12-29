import type { TExercise, TSet } from "../db";

export const exerciseGroups = ["Chest", "Back", "Legs", "Shoulders", "Arms", "Core", "Activity/Cardio"];
const normalize = (text: string) => text.normalize("NFKC").trim().replace(/\s+/gu, " ").toLowerCase();

export function filterExercises(exercises: TExercise[], query: string, group: string) {
  return exercises.filter(
    (e) =>
      !e.archivedAt &&
      normalize(e.name).includes(normalize(query)) &&
      (!group || (e.group || "Unclassified") === group),
  );
}

export function recentExercises(items: TExercise[], sets: TSet[]) {
  const ranks = new Map<string, string>();
  for (const row of sets) {
    const key = row.date + row.createdAt;
    if ((ranks.get(row.exerciseId) ?? "") < key) ranks.set(row.exerciseId, key);
  }
  return items
    .filter((e) => e.pinned || ranks.has(e.id))
    .sort(
      (a, b) =>
        Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
        (ranks.get(b.id) ?? "").localeCompare(ranks.get(a.id) ?? ""),
    )
    .slice(0, 4);
}
