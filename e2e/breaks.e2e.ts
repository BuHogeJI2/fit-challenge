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
