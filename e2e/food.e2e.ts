import { test, expect, type Page } from "@playwright/test";

const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 30, 10));
  await page.goto("/#/food");
  await button(page, "Add to Breakfast").waitFor();
  await page.evaluate(
    async (paths) => {
      const { db } = await import(paths.db);
      const { blankFood } = await import(paths.entry);
      const foods = [
        ["Eggs", 110, 140, 12],
        ["Milk", 200, 50, 3.2],
        ["Yogurt", 150, 80, 8],
      ].map(([name, usual, kcal, protein], i) => ({
        ...blankFood("product", name),
        usual,
        nutrients: { kcal, protein, carbs: 0, fat: 0 },
        basis: i === 1 ? "ml" : "g",
        usualUnit: i === 0 ? "pc" : i === 1 ? "ml" : "g",
        gramsPerUnit: i === 0 ? 55 : null,
        unit: i === 0 ? "pc" : "",
        revision: 1,
      }));
      await db.foods.bulkAdd(foods);
      await db.foodVersions.bulkAdd(foods);
      await db.settings.put({ key: "proteinGoal", value: 150 });
    },
    { db: "/src/lib/db/db.ts", entry: "/src/lib/nutrition/entry.ts" },
  );
});

test("adding several usual portions preserves targets and undoes only the last one", async ({ page }) => {
  await button(page, "Add to Breakfast").click();
  const milk = button(page, "Add Milk usual portion");
  await milk.waitFor();
  await page.evaluate(async () => {
    await Promise.all(document.getAnimations().map((a) => a.finished));
  });
  const before = await milk.boundingBox();
  for (const food of ["Milk", "Eggs", "Yogurt"]) {
    await button(page, "Add " + food + " usual portion").click();
    await expect(page.getByText(food + " added", { exact: false })).toBeVisible();
    expect(await milk.boundingBox()).toEqual(before);
  }
  await expect(page.getByText("374 kcal", { exact: true })).toBeAttached();
  await button(page, "Undo").click();
  await expect(page.getByText("Addition undone.")).toBeVisible();
  expect(await milk.boundingBox()).toEqual(before);
  await button(page, "Close").click();
  await expect(page.getByText("254 kcal", { exact: true })).toBeVisible();
  await expect(page.getByText("19.6 / 150 g")).toBeVisible();
});
