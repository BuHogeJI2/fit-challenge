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

const plans = (page: Page) =>
  page.evaluate(async (path) => (await import(path)).db.foodBreaks.toArray(), "/src/lib/db/db.ts");

async function customBreak(page: Page, from: string, start: string, end: string) {
  await button(page, from).click();
  await button(page, "Pause for multiple days").click();
  await page.getByRole("radio", { name: "Custom dates" }).check();
  await page.getByLabel("First day").fill(start);
  await page.getByLabel("Last day").fill(end);
}

test("a holiday can be edited and resumed early without changing the prior day", async ({ page }) => {
  await customBreak(page, "No data", "2026-12-31", "2026-12-30");
  await expect(button(page, "Check dates")).toBeDisabled();
  await page.getByLabel("Last day").fill("2027-01-02");
  await expect(page.getByText("Tracking resumes on 03.01.2027.")).toBeVisible();
  await button(page, "Pause for 3 days").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goto("/#/today");
  await button(page, "Resume tracking").click();
  await button(page, "Keep break").click();
  await button(page, "Resume tracking").click();
  await button(page, "Edit dates").click();
  await page.getByLabel("Last day").fill("2027-01-04");
  await button(page, "Save dates").click();
  await expect(page.getByText("Tracking resumes on 05.01.2027.")).toBeVisible();
  await button(page, "Resume tracking").click();
  await button(page, "Resume today").click();
  await expect(button(page, "Resume tracking")).toHaveCount(0);
  expect(await plans(page)).toMatchObject([{ start: "2026-12-31", end: "2026-12-31" }]);
});

test("merges only on confirmation and preserves individual exceptions", async ({ page }) => {
  await holiday(page, false);
  await changeMode(page, "Not tracking", "Automatic");
  await customBreak(page, "No data", "2026-12-30", "2027-01-01");
  await expect(page.getByText("Combined · 30.12.2026 – 02.01.2027")).toBeVisible();
  await button(page, "Cancel").click();
  expect(await plans(page)).toMatchObject([{ start: "2026-12-31", exceptions: ["2027-01-01"] }]);
  await button(page, "Close").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await customBreak(page, "No data", "2026-12-30", "2027-01-01");
  await button(page, "Merge breaks · 4 days").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await button(page, "No data").click();
  await button(page, "Edit dates").click();
  await page.getByLabel("First day").fill("2026-12-31");
  await button(page, "Save dates").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goto("/#/food?date=2026-12-30");
  await expect(button(page, "Incomplete")).toBeVisible();
  expect(await plans(page)).toMatchObject([{ start: "2026-12-31", exceptions: ["2027-01-01"] }]);
});

test("future plans can be cancelled and stale previews cannot overwrite a newer schedule", async ({
  page,
}) => {
  await customBreak(page, "No data", "2027-01-05", "2027-01-06");
  await button(page, "Pause for 2 days").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await button(page, "No data").click();
  await button(page, "Edit dates").click();
  await button(page, "Cancel scheduled break").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await plans(page)).toEqual([]);
  await customBreak(page, "No data", "2026-12-31", "2027-01-03");
  await holiday(page, false);
  await button(page, "Pause for 4 days").click();
  await expect(page.getByRole("alert")).toContainText("schedule changed");
  await expect(page.getByLabel("Last day")).toHaveValue("2027-01-03");
  expect(await plans(page)).toMatchObject([{ end: "2027-01-02" }]);
});

test("a foreground date change ends a break without writing to the schedule", async ({ page }) => {
  await holiday(page, false);
  await page.goto("/#/today");
  await expect(button(page, "Resume tracking")).toBeVisible();
  await page.clock.setFixedTime(new Date(2027, 0, 3, 0, 1));
  await page.evaluate(() => window.dispatchEvent(new Event("pageshow")));
  await expect(page.getByText(/Protein goal 150/)).toBeVisible();
  expect(await plans(page)).toMatchObject([{ revision: 1, end: "2027-01-02" }]);
});

test("travel changes the current day without shifting food or stored dates", async ({ page }) => {
  const client = await page.context().newCDPSession(page);
  const zone = async (timezoneId: string) => {
    await client.send("Emulation.setTimezoneOverride", { timezoneId });
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  };
  await zone("America/New_York");
  await page.clock.setFixedTime(new Date("2027-01-03T02:00:00Z"));
  await holiday(page);
  await page.goto("/#/today");
  await expect(button(page, "Resume tracking")).toBeVisible();
  await zone("Europe/Minsk");
  await expect(page.getByText(/Protein goal 150/)).toBeVisible();
  await page.goto("/#/food?date=2026-12-31");
  await expect(page.getByRole("button", { name: /^Bake 100 g.*254 kcal/ })).toBeVisible();
  await expect(button(page, "Not tracking")).toBeVisible();
  expect(await plans(page)).toMatchObject([{ start: "2026-12-31", end: "2027-01-02" }]);
});

test("long coverage pages keep the period counts and expose earlier dates", async ({ page }) => {
  await holiday(page);
  await page.goto("/#/progress/nutrition?range=3M");
  await page.getByRole("button", { name: /Tracking coverage/ }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByText("Not tracking · 1")).toBeVisible();
  await expect(sheet.getByText("31.12", { exact: true })).toBeVisible();
  await button(page, "Earlier").click();
  await expect(sheet.getByText("Not tracking · 1")).toBeVisible();
  await expect(sheet.getByText("31.12", { exact: true })).toHaveCount(0);
  await button(page, "Later").click();
  await expect(sheet.getByText("31.12", { exact: true })).toBeVisible();
});

test("the journal date stays on one line beside a pause", async ({ page }) => {
  await holiday(page);
  await page.goto("/#/food?date=2026-12-31");
  await expect(button(page, "Not tracking")).toBeVisible();
  for (const width of [320, 375, 390]) {
    await page.setViewportSize({ width, height: 812 });
    const date = page.getByLabel("Journal date");
    expect(
      await date.evaluate((input) => {
        const label = input.closest("label")!;
        const range = document.createRange();
        range.selectNodeContents(label.firstChild!);
        return range.getClientRects().length === 1 && label.scrollWidth <= label.clientWidth + 1;
      }),
    ).toBe(true);
  }
});
