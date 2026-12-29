import { syntheticJournal } from "./redesign-fixture";
export function legacyFoodJournal() {
  const base = syntheticJournal();
  const date = "2026-12-27";
  const nutrients = { kcal: 168, protein: 15, fat: 0, carbs: null };
  const product = {
    id: "p",
    name: "Cheese",
    brand: "Farm",
    kind: "product" as const,
    unit: "pack",
    gramsPerUnit: 250,
    usual: 125,
    archived: false,
    revision: 2,
    nutrients,
    ingredients: [],
    yieldGrams: null,
  };
  const recipe = {
    ...product,
    kind: "recipe" as const,
    id: "r",
    name: "Bake",
    ingredients: [{ ref: "p", grams: 250 }],
    yieldGrams: 250,
  };
  const manual = { ...product, id: "m", kind: "manual" as const, name: "Bake", archived: true };
  const foods = [
    product,
    manual,
    recipe,
    { ...recipe, id: "s", name: "Bake II" },
    {
      ...product,
      kind: "meal" as const,
      id: "t",
      name: "Snack",
      ingredients: [
        { ref: "r", grams: 75 },
        { ref: "p", grams: 125 },
      ],
      nutrients: { kcal: null, protein: null, carbs: null, fat: null },
    },
  ];
  const foodLog = [recipe, product, manual].map((food, i) => ({
    id: "l" + i,
    name: food.name,
    ref: food.id,
    grams: 125.75,
    section: "After training",
    revision: 1,
    batch: i < 2 ? "pair" : null,
    date,
    createdAt: base.exportedAt,
    snapshot: { ...nutrients, kcal: i ? 168 : 160 },
  }));
  const drafts = [
    {
      key: "active" as const,
      id: "active1",
      date,
      name: "Later",
      note: "",
      revision: 4,
      blocks: [
        {
          id: "b",
          exerciseId: "x0",
          metric: "reps_weight" as const,
          name: "Bench press",
          rows: [
            { id: "row", load: "72,", minutes: "", seconds: "", reps: "8", note: "keep", completed: false },
          ],
        },
      ],
    },
  ];
  const settings = [
    ...base.data.settings,
    { key: "presets" as const, value: [{ name: "Bag", rounds: 6, work: 180, rest: 60, prepare: 10 }] },
  ];
  return { ...base, schemaVersion: 8 as const, data: { ...base.data, foods, foodLog, drafts, settings } };
}
