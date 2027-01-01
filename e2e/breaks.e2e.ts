import { expect, test, type Page } from "@playwright/test";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(2027, 0, 1, 11));
  await page.goto("/#/food");
  await button(page, "Add to Breakfast").waitFor();
});

async function holiday(page: Page, withFood = true) {
  await page.evaluate(
    async ({ path, fixture, withFood }) => {
      const { db } = await import(path);
      const { holidayMeals } = await import(fixture);
      if (withFood) await db.foodLog.bulkAdd(holidayMeals());
      await db.foodDays.put({ date: "2026-12-30", incomplete: true });
      await db.settings.put({ key: "proteinGoal", value: 150 });
      await db.foodBreaks.put({
        id: "holiday",
        start: "2026-12-31",
        end: "2027-01-02",
        revision: 1,
        exceptions: [],
      });
    },
    { path: "/src/lib/db/db.ts", fixture: "/src/test/holiday-fixture.ts", withFood },
  );
}

test("paused meals stay inspectable across filters and the journal round trip", async ({ page }) => {
  await holiday(page);
  await page.goto("/#/progress/nutrition");
  await expect(page.getByText("155 g avg")).toBeVisible();
  const coverage = page.getByRole("button", { name: /Tracking coverage/ });
  await expect(coverage).toContainText("2 of 6 · 33%");
  await coverage.click();
  await expect(page.getByText("No data · 2")).toBeVisible();
  await button(page, "Done").click();
  const protein = page.getByRole("slider").first();
  await expect(protein).toHaveAttribute("aria-valuetext", /31.12.2026.*19.6 g.*Not tracking.*excluded/);
  await button(page, "All logged").click();
  await expect(page.getByText("113.9 g avg")).toBeVisible();
  await expect(coverage).toContainText("2 of 6 · 33%");
  await page.getByText("All logged totals and shares").click();
  await expect(page.getByText("5,028 kcal", { exact: true })).toBeVisible();
  await protein.press("End");
  await expect(protein).toHaveAttribute("aria-valuetext", /01.01.2027.*Not tracking/);
  await page.getByRole("link", { name: /01.01.2027 · Not tracking/ }).click();
  await button(page, "Add to Breakfast").waitFor();
  await page.goBack();
  await expect(protein).toHaveAttribute("aria-valuetext", /01.01.2027.*Not tracking/);
  await expect(button(page, "All logged")).toHaveAttribute("aria-pressed", "true");
});

test("empty pauses have no invented values and remain keyboard accessible", async ({ page }) => {
  await holiday(page, false);
  await page.goto("/#/progress/nutrition");
  const slider = page.getByRole("slider").first();
  await expect(slider).toHaveAttribute("aria-valuetext", /—.*Not tracking/);
  await expect(page.getByText("0 of 6 · 0%", { exact: false })).toBeVisible();
  await slider.press("ArrowLeft");
  await expect(slider).toHaveAttribute("aria-valuetext", /31.12.2026.*Not tracking/);
});

async function changeMode(page: Page, from: string, mode: string) {
  await button(page, from).click();
  await page.getByRole("radio", { name: new RegExp("^" + mode) }).check();
  await button(page, "Done").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

test("empty day status can be cancelled, changed and cleared without creating food", async ({ page }) => {
  await button(page, "Previous day").click();
  await button(page, "No data").click();
  await page.getByRole("radio", { name: /^Not tracking/ }).check();
  await page.goBack();
  await expect(button(page, "No data")).toBeVisible();
  await changeMode(page, "No data", "Not tracking");
  await page.reload();
  await button(page, "Edit status").click();
  await page.getByRole("radio", { name: /^Automatic/ }).check();
  await button(page, "Done").click();
  await expect(button(page, "No data")).toBeVisible();
  await changeMode(page, "No data", "Incomplete");
  await expect(button(page, "Incomplete")).toBeVisible();
  expect(
    await page.evaluate(async (path) => (await import(path)).db.foodLog.count(), "/src/lib/db/db.ts"),
  ).toBe(0);
});

test("Today keeps goals hidden when adding and deleting food on a one-day break", async ({ page }) => {
  await page.evaluate(
    async (paths) => {
      const { db } = await import(paths.db);
      const { legacyFoodJournal } = await import(paths.fixture);
      const [product] = legacyFoodJournal().data.foods;
      await db.foods.add(product);
      await db.foodVersions.add(product);
      await db.settings.put({ key: "proteinGoal", value: 150 });
    },
    { db: "/src/lib/db/db.ts", fixture: "/src/test/legacy-food-fixture.ts" },
  );
  await changeMode(page, "No data", "Not tracking");
  await page.goto("/#/today");
  await expect(page.getByText("Tracking resumes tomorrow.")).toBeVisible();
  await expect(page.getByText(/Protein goal/)).toHaveCount(0);
  await button(page, "Add food").click();
  await page.getByRole("combobox", { name: "Meal" }).selectOption("Breakfast");
  await page.getByRole("button", { name: /Add Cheese.*usual portion/ }).click();
  await expect(page.getByText(/Added ·/)).toBeVisible();
  await button(page, "Close").click();
  await expect(page.getByText("210 kcal")).toBeVisible();
  await expect(page.getByText(/remaining/)).toHaveCount(0);
  await page.goto("/#/food");
  await page
    .getByRole("button", { name: /^Cheese/ })
    .first()
    .click();
  await button(page, "Delete entry").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("No food logged")).toBeVisible();
  await expect(button(page, "Not tracking")).toBeVisible();
  await page.getByRole("link", { name: "Today", exact: true }).click();
  await button(page, "Resume tracking").click();
  await expect(page.getByText(/Protein goal 150/)).toBeVisible();
});

test("weekly reports count Monday through yesterday separately from the prior week", async ({ page }) => {
  await holiday(page);
  await page.goto("/#/progress/weekly");
  const coverage = page.getByRole("button", { name: /Tracking coverage/ });
  await expect(coverage).toContainText("1 of 4 · 25%");
  await expect(page.getByText("2,300 kcal", { exact: true })).toBeVisible();
  await expect(page.getByText("160 g", { exact: true })).toBeVisible();
  await expect(page.getByText(/Prior coverage 0 of 5/)).toBeVisible();
  await button(page, "All logged").click();
  await expect(page.getByText("1,337 kcal", { exact: true })).toBeVisible();
  await expect(page.getByText("95.8 g", { exact: true })).toBeVisible();
  await expect(coverage).toContainText("1 of 4 · 25%");
  await button(page, "4 weeks").click();
  await expect(coverage).toContainText("2 of 27");
  await button(page, "Month").click();
  await expect(coverage).toContainText("No completed days yet");
  await expect(coverage).not.toContainText("Limited data");
});
