import { expect, test, type Page } from "@playwright/test";
import type { TBackupFile } from "../src/lib/backup";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const input = (page: Page, name: string) => page.getByLabel(name, { exact: true });

async function snapshot(page: Page): Promise<TBackupFile["data"]> {
  return page.evaluate(
    async (path) => (await (await import(path)).exportData()).data,
    "/src/lib/backup/index.ts",
  );
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 27, 15));
  await page.goto("/#/today");
  await expect(button(page, "Log your first weight")).toBeVisible();
  await page.evaluate(
    async (paths) => {
      const { syntheticJournal } = await import(paths.fixture);
      const { parseBackup, serializeBackup, restoreBackup } = await import(paths.backup);
      const file = parseBackup(serializeBackup(syntheticJournal()));
      if (!file.ok) throw Error(file.errors.join());
      await restoreBackup(file.data);
    },
    { fixture: "/src/test/redesign-fixture.ts", backup: "/src/lib/backup/index.ts" },
  );
  await expect(button(page, "+ Log weight")).toBeVisible();
});

async function pauseToday(page: Page) {
  await page.evaluate(async (path) => {
    const { db } = await import(path);
    await db.foodBreaks.put({
      id: "pause", start: "2026-12-27", end: "2026-12-29", revision: 1, exceptions: [],
    });
  }, "/src/lib/db/db.ts");
  await expect(button(page, "Resume tracking")).toBeVisible();
}

test("cancel Back keeps a changed weight, then save updates one date", async ({ page }) => {
  await pauseToday(page);
  await button(page, "+ Log weight").click();
  const weight = input(page, "Weight in kg");
  await weight.fill("82,3");
  const dialog = page.waitForEvent("dialog");
  await page.evaluate(() => history.back());
  const prompt = await dialog;
  await prompt.dismiss();
  await expect(weight).toHaveValue("82,3");
  await button(page, "Save").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const { weightEntries } = await snapshot(page);
  expect(weightEntries).toHaveLength(91);
  expect(weightEntries.find((row) => row.date === "2026-12-27")).toMatchObject({ weightKg: 82.3, id: "w0" });
});

test("a second editor cannot replace a saved draft, reload finishes it once", async ({ page, context }) => {
  await button(page, "Start workout").click();
  await button(page, "+ Add exercise").click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Bench press/ })
    .first()
    .click();
  await expect(page.getByText("Saved on this device")).toBeVisible();
  const other = await context.newPage();
  await other.goto("/#/workout");
  await expect(input(other, "kg set 1")).toBeVisible();
  await input(page, "kg set 1").fill("72.55");
  await input(page, "Reps set 1").fill("10");
  await button(page, "Done set 1").click();
  await expect(button(page, "Done set 1")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Collapse").click();
  await expect(input(page, "kg set 1")).toHaveCount(0);
  await button(page, "Show 1").click();
  await expect(input(page, "kg set 1")).toHaveValue("72.55");
  await button(page, "+ Add set").click();
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await expect(button(other, "Reload draft")).toBeVisible();
  await expect(button(other, "Finish")).toBeDisabled();
  await page.reload();
  await expect(input(page, "kg set 1")).toHaveValue("72.55");
  await button(page, "Finish").click();
  await button(page, "Finish without incomplete sets").click();
  await expect(page).toHaveURL(/trainings\//);
  const data = await snapshot(other);
  expect(data.drafts).toEqual([]);
  expect(data.trainings).toHaveLength(66);
  expect(data.sets).toHaveLength(776);
  expect(data.sets.find((row) => row.weightKg === 72.55)).toMatchObject({
    reps: 10,
    blockIndex: 0,
    rowIndex: 0,
  });
});

test("failed workout edits survive cancelled navigation and retry", async ({ page }) => {
  await button(page, "Start workout").click();
  const name = input(page, "Workout name");
  await name.fill("Original");
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await page.evaluate(async (path) => {
    const { db } = await import(path);
    const stop = () => {
      db.drafts.hook("updating").unsubscribe(stop);
      throw new DOMException("Storage full", "QuotaExceededError");
    };
    db.drafts.hook("updating", stop);
  }, "/src/lib/db/index.ts");
  await name.fill("Unsaved workout");
  await expect(page.getByRole("alert")).toContainText("Storage full");
  const today = page.getByRole("link", { name: "Today", exact: true });
  const prompts: string[] = [];
  page.on("dialog", async (dialog) => {
    prompts.push(dialog.message());
    await dialog.dismiss();
  });
  await today.click();
  await expect(name).toHaveValue("Unsaved workout");
  await page.evaluate(() => history.back());
  await expect.poll(() => prompts.length).toBe(2);
  await expect(page).toHaveURL(/#\/workout$/);
  await expect(name).toHaveValue("Unsaved workout");
  await button(page, "Retry save").click();
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await today.click();
  await expect(page).toHaveURL(/#\/today$/);
  await button(page, "Resume workout · Unsaved workout").click();
  await expect(name).toHaveValue("Unsaved workout");
  expect(prompts).toHaveLength(2);
});

test("disabling timer sound after reset silences later rounds", async ({ page }) => {
  await page.goto("/#/train/timer");
  await page.clock.install({ time: new Date(2026, 11, 27, 15) });
  let count = 0;
  await page.exposeFunction("recordCue", () => count++);
  await page.evaluate(() => {
    const create = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      void (window as Window & typeof globalThis & { recordCue(): Promise<void> }).recordCue();
      return create.call(this);
    };
  });
  await input(page, "Preparation").fill("00:01");
  await input(page, "Rounds").fill("1");
  await input(page, "Round").fill("00:04");
  await button(page, "Start timer").click();
  await page.clock.fastForward(1200);
  await expect.poll(() => count).toBeGreaterThan(0);
  await button(page, "Pause").click();
  await button(page, "Reset").click();
  await input(page, "Sound").uncheck();
  const before = count;
  await button(page, "Start timer").click();
  await page.clock.fastForward(1200);
  await button(page, "Pause").click();
  await button(page, "Resume").click();
  await page.clock.fastForward(4500);
  await expect(button(page, "Skip")).toBeVisible();
  expect(count).toBe(before);
});

test("a cooked portion retains its nutrient snapshot across reload", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto("/#/food");
  const previous = page.getByRole("button", { name: "Previous day" });
  await expect(previous).toBeVisible();
  expect((await previous.boundingBox())?.width).toBeGreaterThanOrEqual(44);
  await previous.tap();
  await expect(input(page, "Journal date")).toHaveValue("2026-12-26");
  await expect(page.getByText("26.12.2026")).toBeVisible();
  await page.getByRole("button", { name: "Next day" }).tap();
  await expect(input(page, "Journal date")).toHaveValue("2026-12-27");
  await button(page, "Add to Breakfast").click();
  await button(page, "Create food").click();
  await button(page, "+ Product").click();
  await input(page, "Name").fill("Cottage cheese");
  await input(page, "Calories").fill("150");
  await input(page, "Protein").fill("12");
  await button(page, "Save product").click();
  await input(page, "Portion").fill("200");
  await page.getByRole("dialog").getByRole("button", { name: "Add to Breakfast", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await button(page, "Add to Breakfast").click();
  await button(page, "Create food").click();
  await button(page, "+ Dish").click();
  await button(page, "Ingredients").click();
  await input(page, "Name").fill("Casserole");
  await button(page, "+ Add ingredient").click();
  await input(page, "Grams 1").fill("200");
  await input(page, "Cooked yield").fill("150");
  await button(page, "Save dish").click();
  await input(page, "Portion").fill("75");
  await page.getByRole("dialog").getByRole("button", { name: "Add to Breakfast", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("450 kcal", { exact: true }).first()).toBeVisible();
  const { foodLog } = await snapshot(page);
  expect(foodLog).toHaveLength(2);
  expect(foodLog).toContainEqual(
    expect.objectContaining({ grams: 75, snapshot: { kcal: 200, protein: 16, carbs: null, fat: null } }),
  );
});

test("timer survives delayed frames and pause, saves one separate activity", async ({ page }) => {
  await pauseToday(page);
  await button(page, "Start workout").click();
  await expect(button(page, "+ Add exercise")).toBeVisible();
  await expect.poll(async () => (await snapshot(page)).drafts?.length).toBe(1);
  const draft = (await snapshot(page)).drafts;
  await page.goto("/#/train/timer");
  await page.clock.install({ time: new Date(2026, 11, 27, 15) });
  await input(page, "Rounds").fill("2");
  await input(page, "Round").fill("00:02");
  await input(page, "Rest").fill("00:01");
  await input(page, "Preparation").fill("00:01");
  await button(page, "Start timer").click();
  await page.clock.fastForward(1400);
  await button(page, "Pause").click();
  await page.clock.fastForward(90000);
  await button(page, "Resume").click();
  await page.clock.fastForward(5100);
  await button(page, "Save activity").click();
  const save = page.locator("dialog form").getByRole("button", { name: "Save activity" });
  await expect(save).toBeEnabled();
  await save.evaluate((node) => {
    (node as HTMLButtonElement).click();
    (node as HTMLButtonElement).click();
  });
  await expect(button(page, "Start timer")).toBeVisible();
  const data = await snapshot(page);
  expect(data.trainings).toHaveLength(66);
  expect(data.sets).toHaveLength(776);
  expect(data.sets.filter((row) => row.durationSeconds === 5)).toHaveLength(1);
  expect(data.drafts).toEqual(draft);
});

test("a failed weight write preserves the form, retry updates the same record", async ({ page }) => {
  const before = await snapshot(page);
  await button(page, "+ Log weight").click();
  await input(page, "Weight in kg").fill("81.4");
  await input(page, "Note, optional").fill("After walking");
  await page.evaluate(async (path) => {
    const { db } = await import(path);
    const stop = () => {
      db.weightEntries.hook("updating").unsubscribe(stop);
      throw new DOMException("Storage full", "QuotaExceededError");
    };
    db.weightEntries.hook("updating", stop);
  }, "/src/lib/db/index.ts");
  await button(page, "Save").click();
  await expect(page.getByRole("alert")).toBeVisible();
  expect(await snapshot(page)).toEqual(before);
  await expect(input(page, "Weight in kg")).toHaveValue("81.4");
  await expect(input(page, "Note, optional")).toHaveValue("After walking");
  await button(page, "Save").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const after = await snapshot(page);
  expect(after.weightEntries).toHaveLength(91);
  expect(after.weightEntries.find((entry) => entry.id === "w0")).toMatchObject({
    weightKg: 81.4,
    note: "After walking",
  });
});

test("Progress adds the fourth set to the draft without absorbing Boxing", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 29, 12));
  await page.reload();
  await button(page, "Log activity").click();
  await button(page, "Change activity").click();
  await button(page, "Boxing").click();
  await button(page, "Save activity").click();
  await button(page, "Start workout").click();
  await button(page, "+ Add exercise").click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Bench press/ })
    .first()
    .click();
  for (let i = 1; i <= 3; i++) {
    if (i > 1) await button(page, "+ Add set").click();
    await button(page, "Done set " + i).click();
  }
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await page.goto("/#/exercises/x0");
  await page
    .getByRole("button", { name: /^Repeat / })
    .last()
    .click();
  await page.getByRole("button", {name: /^Active workout/}).click();
  await button(page, "Add to active workout").click();
  await expect(page.getByText("Added to active workout.")).toBeVisible();
  const pending = await snapshot(page);
  expect(pending.drafts?.[0].blocks[0].rows).toHaveLength(4);
  expect(pending.trainings).toHaveLength(66);
  await page.goto("/#/workout");
  await page.reload();
  await button(page, "Finish").click();
  await button(page, "Save workout").click();
  await expect(page).toHaveURL(/trainings\//);
  const result = await snapshot(page);
  const rows = result.sets.filter((s) => s.date === "2026-12-29");
  expect(rows.filter((s) => s.exerciseId === "x3")).toHaveLength(1);
  expect(rows.filter((s) => s.exerciseId === "x0")).toHaveLength(4);
  expect(new Set(rows.map((s) => s.trainingId)).size).toBe(2);
});

test("piece portions retain their conversion when the source changes", async ({ page }) => {
  await page.goto("/#/food");
  await button(page, "Add to Breakfast").click();
  await button(page, "Create food").click();
  await button(page, "+ Product").click();
  await input(page, "Name").fill("Milk");
  await button(page, "Per 100 ml").click();
  await input(page, "Calories").fill("40");
  await button(page, "Pieces").click();
  await input(page, "Volume per piece").fill("250");
  await input(page, "Usual portion").fill("2");
  await button(page, "Save product").click();
  await expect(input(page, "Portion")).toHaveValue("2");
  await page.getByRole("dialog").getByRole("button", { name: "Add to Breakfast", exact: true }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toHaveCount(0);
  await button(page, "Library").click();
  await page.getByRole("button", { name: /^Milk/ }).click();
  await button(page, "Edit").click();
  await input(page, "Name").fill("Whole milk");
  await input(page, "Volume per piece").fill("200");
  await button(page, "Save changes").click();
  await expect(sheet.getByText("Whole milk", { exact: true })).toBeVisible();
  await page.getByLabel("More actions").click();
  await button(page, "Duplicate").click();
  await button(page, "Save product").click();
  await expect(sheet.getByText("Whole milk copy", { exact: true })).toBeVisible();
  const data = await snapshot(page);
  expect(data.foods).toHaveLength(2);
  expect(data.foods?.map((f) => f.usual)).toEqual([400, 400]);
  expect(data.foodLog).toHaveLength(1);
  expect(data.foodLog?.[0]).toMatchObject({
    name: "Milk",
    grams: 500,
    measurement: { unit: "pc", basis: "ml", factor: 250, amount: 2 },
  });
});

test("review skips unknown recipes, retries a failed correction and undoes after reload", async ({
  page,
}) => {
  await page.evaluate(
    async (paths) => {
      const { legacyFoodJournal } = await import(paths.fixture);
      const { parseBackup, restoreBackup } = await import(paths.backup);
      const parsed = parseBackup(JSON.stringify(legacyFoodJournal()));
      if (!parsed.ok) throw Error(parsed.errors.join());
      await restoreBackup(parsed.data);
    },
    { fixture: "/src/test/legacy-food-fixture.ts", backup: "/src/lib/backup/index.ts" },
  );
  const details = async () => {
    await page.goto("/#/food");
    await button(page, "Library").click();
    await page.getByRole("button", { name: /^Cheese Farm/ }).click();
  };
  await details();
  await button(page, "Edit").click();
  await page.getByText(/^Label values/).click();
  await input(page, "Calories").fill("180");
  await button(page, "Review changes").click();
  await expect(page.getByText(/Original recipe unavailable/)).toBeVisible();
  await page.evaluate(async (path) => {
    const { db } = await import(path);
    const stop = () => {
      db.corrections.hook("creating").unsubscribe(stop);
      throw Error("Storage full");
    };
    db.corrections.hook("creating", stop);
  }, "/src/lib/db/index.ts");
  await button(page, "Save and update all").click();
  await expect(page.getByRole("alert")).toContainText("Storage full");
  const calories = async () => (await snapshot(page)).foodLog?.map((row) => row.snapshot.kcal);
  expect(await calories()).toEqual([160, 168, 168]);
  await button(page, "Review changes").click();
  await button(page, "Save and update all").click();
  await expect(page.getByText("1 entry updated.")).toBeVisible();
  expect(await calories()).toEqual([160, 180, 168]);
  await button(page, "Close").click();
  await page.reload();
  await details();
  await page.getByRole("button", { name: /^Change history/ }).click();
  await button(page, "Undo").click();
  await expect(page.getByText("Previous values restored.")).toBeVisible();
  expect(await calories()).toEqual([160, 168, 168]);
});

test("dish methods keep unfinished input and cancelling a copy leaves no new logs", async ({ page }) => {
  await page.goto("/#/food");
  await button(page, "Library").click();
  await button(page, "Create food").click();
  await button(page, "+ Dish").click();
  await input(page, "Name").fill("Soup");
  await input(page, "Calories").fill("83");
  await button(page, "Ingredients").click();
  await input(page, "Cooked yield").fill("300");
  await button(page, "Known nutrition").click();
  await expect(input(page, "Calories")).toHaveValue("83");
  await button(page, "Ingredients").click();
  await expect(input(page, "Cooked yield")).toHaveValue("300");
  await button(page, "Known nutrition").click();
  await button(page, "Save dish").click();
  await page.getByLabel("More actions").click();
  await button(page, "Duplicate").click();
  await button(page, "Cancel").click();
  await page.getByLabel("More actions").click();
  await button(page, "Archive").click();
  await button(page, "Restore").click();
  await expect(button(page, "Add to meal")).toBeVisible();
  const data = await snapshot(page);
  expect(data.foods).toMatchObject([
    { name: "Soup", kind: "manual", archived: false, nutrients: { kcal: 83 } },
  ]);
  expect(data.foodLog).toEqual([]);
});

test("reviewed calorie edits and undo refresh every period and preserve macro shares", async ({ page }) => {
  await page.evaluate(
    async (paths) => {
      const { db } = await import(paths.db);
      const { correctionFixture } = await import(paths.fixture);
      const state = correctionFixture();
      for (const f of [...state.foods, ...state.foodVersions]) {
        f.name = f.id;
        f.archived = false;
      }
      for (const row of state.foodLog) if (row.date === "2026-12-20") row.date = "2026-12-27";
      await db.foods.bulkAdd(state.foods);
      await db.foodVersions.bulkAdd(state.foodVersions);
      await db.foodLog.bulkAdd(state.foodLog);
      await db.settings.put({ key: "proteinGoal", value: 120 });
    },
    { db: "/src/lib/db/index.ts", fixture: "/src/test/correction-fixture.ts" },
  );
  const check = async (current: string, prior: string) => {
    for (const destination of ["today", "food"]) {
      await page.goto("/#/" + destination);
      await expect(page.getByText(current + " kcal", { exact: true }).first()).toBeVisible();
      await expect(page.getByText("108.6 / 120 g")).toBeVisible();
    }
    await button(page, "How macro energy is calculated").click();
    await expect(page.getByRole("dialog").getByText("40.2%")).toBeVisible();
    await button(page, "Close").click();
    await page.goto("/#/progress/weekly");
    await button(page, "All logged").click();
    await expect(page.getByText(current + " kcal", { exact: true })).toHaveCount(2);
    await expect(page.getByRole("slider")).toHaveAttribute(
      "aria-valuetext",
      new RegExp("Energy " + current + " kcal"),
    );
    await page.goto("/#/progress/nutrition?range=1W&until=2026-12-10");
    await expect(page.getByText(prior + " kcal avg")).toBeVisible();
    await page.goto("/#/food");
    await button(page, "Library").click();
    await button(page, "Dishes").click();
    await page.getByRole("button", { name: /^label Farm/ }).click();
  };
  await check("1,288", "320");
  await button(page, "Edit").click();
  await input(page, "Calories").fill("180");
  await button(page, "Review changes").click();
  await button(page, "Save and update all").click();
  await expect(page.getByText("3 entries updated.")).toBeVisible();
  await button(page, "Close").click();
  await check("1,336", "360");
  await page.getByRole("button", { name: /^Change history/ }).click();
  await button(page, "Undo").click();
  await expect(page.getByText("Previous values restored.")).toBeVisible();
  await button(page, "Close").click();
  await check("1,288", "320");
});

test("library search covers later pages and preserves the filter after returning", async ({ page }) => {
  await page.evaluate(
    async (paths) => {
      const { db } = await import(paths.db);
      const { legacyFoodJournal } = await import(paths.fixture);
      const product = legacyFoodJournal().data.foods[0];
      await db.foods.bulkAdd(
        Array.from({ length: 150 }, (_, i) => ({
          ...product,
          id: "p" + i,
          name: "Long product with an extended name " + i,
        })),
      );
    },
    { db: "/src/lib/db/index.ts", fixture: "/src/test/legacy-food-fixture.ts" },
  );
  await page.goto("/#/food?library=1");
  await button(page, "Products").click();
  await button(page, "Show more").click();
  await input(page, "Search all foods").fill("Farm 149");
  const star = page.getByRole("button", { name: /^Favorite Long/ });
  await star.click();
  await expect(star).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await star.click();
  await expect(star).toHaveAttribute("aria-pressed", "false");
  await input(page, "Sort foods").selectOption("Alphabetical");
  await page.getByRole("button", { name: /^Long product/ }).click();
  await button(page, "Back").click();
  await expect(input(page, "Search all foods")).toHaveValue("Farm 149");
  expect((await snapshot(page)).foodLog).toEqual([]);
});

test("quick add targets a backdated Snack and undoes only the saved portion", async ({ page }) => {
  await page.evaluate(
    async (paths) => {
      const { db } = await import(paths.db);
      const { legacyFoodJournal } = await import(paths.fixture);
      const item = legacyFoodJournal().data.foods[0];
      await db.foods.add({
        ...item,
        name: "Eggs",
        usualUnit: "pc",
        gramsPerUnit: 55,
        unit: "pc",
        usual: 110,
        nutrients: { ...item.nutrients, kcal: 140, protein: 12 },
      });
      await db.foodVersions.add(await db.foods.get(item.id));
    },
    { db: "/src/lib/db/index.ts", fixture: "/src/test/legacy-food-fixture.ts" },
  );
  await page.goto("/#/food?date=2026-12-20");
  await button(page, "Add to Snack").click();
  await button(page, "Add Eggs usual portion").click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByText("Added · 2 pcs")).toBeVisible();
  expect((await snapshot(page)).foodLog).toMatchObject([
    { date: "2026-12-20", section: "Snack", grams: 110 },
  ]);
  await sheet.getByRole("button", { name: "Undo" }).click();
  await expect(sheet.getByText("Addition undone.").first()).toBeVisible();
  expect((await snapshot(page)).foodLog).toEqual([]);
  await sheet.getByRole("button", { name: /^Eggs Farm/ }).click();
  await input(page, "Portion").fill("1");
  await expect(sheet.getByText("77 kcal")).toBeVisible();
  await expect(sheet.getByText(/6.6 g protein/)).toBeVisible();
});

test("Today logs pinned Boxing separately from the active draft and undoes it", async ({ page }) => {
  await page.evaluate(async (path) => {
    const { db } = await import(path);
    await db.exercises.update("x3", { pinned: true });
  }, "/src/lib/db/index.ts");
  await button(page, "Start workout").click();
  await expect(page).toHaveURL(/workout/);
  await page.goto("/#/today");
  const before = await snapshot(page);
  await button(page, "+ Boxing").click();
  await expect(page.getByText("Boxing logged.")).toBeVisible();
  const after = await snapshot(page);
  expect(after.trainings).toHaveLength(66);
  expect(after.drafts).toEqual(before.drafts);
  await button(page, "Undo").click();
  await expect.poll(async () => (await snapshot(page)).trainings.length).toBe(65);
  await button(page, "+ Log weight").click();
  await expect(input(page, "Weight in kg")).toBeVisible();
  await expect(page).toHaveURL(/today/);
});

test("scrolling history restores older weeks and the selected visit", async ({ page }) => {
  await page.goto("/#/exercises");
  await button(page, "Show older weeks").click();
  const link = page.getByRole("link", { name: /^Training \d/ }).last();
  const href = await link.getAttribute("href");
  await link.click();
  await page.getByRole("link", { name: "Back to week" }).click();
  await expect(page).toHaveURL(/weeks=8/);
  await expect(page.locator('a[href="' + href + '"]')).toBeFocused();
});

test("weight inspection follows every raw observation and resets with the range", async ({ page }) => {
  await page.goto("/#/weight");
  await button(page, "All").click();
  const plot = page.getByRole("slider", { name: "Body weight (kg)" });
  await expect(plot).toHaveAttribute("aria-valuemax", "91");
  await plot.press("Home");
  await expect(plot).toHaveAttribute("aria-valuetext", /01.09.2026 .*Trend/);
  await plot.press("ArrowRight");
  await expect(plot).toHaveAttribute("aria-valuenow", "2");
  await button(page, "1W").click();
  await expect(plot).toHaveAttribute("aria-valuetext", /27.12.2026 .*85.4 kg/);
  await button(page, "Previous period").click();
  await expect(input(page, "End of period")).toHaveValue("2026-12-20");
  await expect(plot).toHaveAttribute("aria-valuetext", /20.12.2026/);
});

test("compares the same day across four scales and returns to the original range", async ({ page }) => {
  await page.goto("/#/weight?range=3M");
  await page.getByRole("link", { name: /Weekly overview/ }).click();
  await button(page, "4 weeks").click();
  const plot = page.getByRole("slider", { name: /Weight, Energy/ });
  await expect(plot).toHaveAttribute("aria-valuemax", "28");
  await plot.press("Home");
  await expect(plot).toHaveAttribute("aria-valuetext", /30.11.2026 .*Energy — .*Protein —/);
  await plot.press("End");
  await expect(plot).toHaveAttribute("aria-valuetext", /27.12.2026 .*Weight 85.4 kg .*Training 2 sessions/);
  await page.getByRole("link", { name: "Back to Weight", exact: true }).click();
  await expect(page).toHaveURL(/weight\?range=3M$/);
});

test("timer works without audio, recovers the right interval, and exits only deliberately", async ({
  page,
}) => {
  await page.goto("/#/train/timer");
  await page.clock.install({ time: new Date(2026, 11, 27, 15) });
  await page.evaluate(() =>
    Object.defineProperty(window, "AudioContext", {
      value: class {
        constructor() {
          throw Error("denied");
        }
      },
    }),
  );
  await expect(button(page, "Bag")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Increase Rounds").click();
  await expect(button(page, "Bag")).toHaveAttribute("aria-pressed", "false");
  await button(page, "Bag").click();
  await button(page, "Start timer").click();
  await page.clock.fastForward(503000);
  await expect(page.getByText(/Round 3 \/ 6/)).toBeVisible();
  await expect(page.getByText("Next · Rest 01:00")).toBeVisible();
  page.once("dialog", (dialog) => dialog.dismiss());
  await button(page, "End session").click();
  await button(page, "Pause").click();
  page.once("dialog", (dialog) => dialog.accept());
  await button(page, "End session").click();
  await button(page, "Start timer").click();
  await page.clock.fastForward(1391000);
  await button(page, "Skip").click();
  await expect(button(page, "Start timer")).toBeVisible();
  expect((await snapshot(page)).sets).toHaveLength(775);
});

test("an inspected exercise day survives a visit to its original training", async ({ page }) => {
  await page.goto("/#/exercises/x0?range=All");
  const chart = page.getByRole("slider", { name: "Heaviest set (kg)" });
  await chart.press("Home");
  await expect(chart).toHaveAttribute("aria-valuenow", "1");
  const readout = await chart.getAttribute("aria-valuetext");
  await page
    .getByRole("link", { name: /^Training \d+ ·/ })
    .first()
    .click();
  await page.getByRole("link", { name: "Back to week" }).click();
  await expect(chart).toHaveAttribute("aria-valuetext", readout!);
  await button(page, "1W").click();
  await expect(chart).toHaveAttribute("aria-valuetext", /27.12.2026 .*70 kg/);
});

test("appearance follows the selected theme on resume and system changes", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("/#/settings");
  const mode = page.getByLabel("Appearance");
  const verify = async (scheme: string) => {
    await expect
      .poll(() =>
        page.evaluate(() => {
          const root = document.documentElement;
          const color = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.content;
          return [
            getComputedStyle(root).colorScheme,
            color === getComputedStyle(root).getPropertyValue("--color-ground").trim(),
            getComputedStyle(root).backgroundColor === getComputedStyle(document.body).backgroundColor,
          ];
        }),
      )
      .toEqual([scheme, true, true]);
  };
  await verify("dark");
  await mode.selectOption("light");
  await verify("light");
  await page.reload();
  await expect(mode).toHaveValue("light");
  await page.evaluate(() => window.dispatchEvent(new Event("pageshow")));
  await verify("light");
  await mode.selectOption("dark");
  await verify("dark");
  await page.emulateMedia({ colorScheme: "light" });
  await verify("dark");
  await mode.selectOption("system");
  await verify("light");
  await page.emulateMedia({ colorScheme: "dark" });
  await verify("dark");
});

test("a newly created product stays searchable after changing the selection", async ({ page }) => {
  await page.goto("/#/food");
  await button(page, "Add to Breakfast").click();
  const sheet = page.getByRole("dialog");
  await input(page, "Search foods and templates").fill("Kefir");
  await button(page, "Create food").click();
  await button(page, "+ Product").click();
  await input(page, "Calories").fill("52");
  await button(page, "Save product").click();
  await button(page, "Change selection").click();
  await expect(sheet.getByRole("button", { name: "Add Kefir usual portion" })).toBeVisible();
  expect((await snapshot(page)).foodLog).toHaveLength(0);
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(button(page, "Add to Breakfast")).toBeFocused();
});

test("progress ranges persist independently with explicit links taking precedence", async ({page}) => {
  const tabs = [
    ["weight","1M","3M"],
    ["exercises/x0","3M","1W"],
    ["progress/nutrition","1W","1M"],
  ];
  for (const [tab,initial,next] of tabs) {
    await page.goto("/#/" + tab);
    await expect(button(page, initial)).toHaveAttribute("aria-pressed","true");
    await button(page, next).click();
    await expect(button(page, next)).toHaveAttribute("aria-pressed","true");
  }
  for (const [tab,,next] of tabs) {
    await page.goto("/#/" + tab);
    await page.reload();
    await expect(button(page, next)).toHaveAttribute("aria-pressed","true");
  }
  await page.goto("/#/progress/nutrition?range=All");
  await expect(button(page,"All")).toHaveAttribute("aria-pressed","true");
});

test("same-day session labels match and a fourth set goes to 18:10 alone", async ({page}) => {
  await page.clock.setFixedTime(new Date(2026, 11, 29, 19));
  await page.reload();
  await page.evaluate(async path => {
    const { db } = await import(path);
    for (const [index,startTime] of ["18:10","18:42"].entries()) {
      const id = "work" + index;
      await db.trainings.add({...await db.trainings.get("t0"), id, name:null,date:"2026-12-29",startTime});
      for (let i=0;i<(index ? 1 : 3);i++)
        await db.sets.add({...await db.sets.get("s0"),id:id+i,trainingId:id,date:"2026-12-29"});
    }
  }, "/src/lib/db/db.ts");
  await page.goto("/#/exercises/x0");
  await expect(page.getByRole("link",{name:/Bench press · 18:10.*3 sets/})).toBeVisible();
  await expect(page.getByRole("link",{name:/Bench press · 18:42.*1 set/})).toBeVisible();
  await button(page,"Log set").click();
  await page.getByRole("button",{name:/Bench press · 18:10.*3 sets/}).click();
  await button(page,"Add to 18:10 training").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const data = await snapshot(page);
  expect(data.sets.filter(s=>s.trainingId==="work0")).toHaveLength(4);
  expect(data.sets.filter(s=>s.trainingId==="work1")).toHaveLength(1);
});

test("untimed sessions retain separate totals and require an explicit destination", async ({page}) => {
  await pauseToday(page);
  await page.clock.setFixedTime(new Date(2026, 11, 29, 19));
  await page.reload();
  await page.evaluate(async path => {
    const { db } = await import(path);
    for (const [index,startTime] of [null,null].entries()) {
      const id = "work" + index;
      await db.trainings.add({...await db.trainings.get("t0"), id, name:null,date:"2026-12-29",startTime});
      for (let i=0;i<(index ? 1 : 3);i++)
        await db.sets.add({...await db.sets.get("s0"),id:id+i,trainingId:id,date:"2026-12-29"});
    }
    await db.trainings.add({...await db.trainings.get("t0"), id:"box",name:null,date:"2026-12-29"});
    await db.sets.add({...await db.sets.get("s3"),id:"boxing",trainingId:"box",date:"2026-12-29",durationSeconds:3600});
  }, "/src/lib/db/db.ts");
  await page.goto("/#/progress/weekly");
  await expect(page.getByText("2,240 kg × reps")).toBeVisible();
  await expect(page.getByText("1 visit", {exact:true})).toBeVisible();
  await expect(page.getByRole("link",{name:/Boxing.*60 min/})).toBeVisible();
  await expect(page.getByRole("link",{name:/Bench press.*3 sets/})).toBeVisible();
  await page.goto("/#/exercises/x0");
  await expect(page.getByRole("link",{name:/Bench press.*3 sets/})).toBeVisible();
  await expect(page.getByRole("link",{name:/Bench press.*1 set/})).toBeVisible();
  await button(page,"Log set").click();
  await page.getByRole("button",{name:/^Bench press.*1 set/}).click();
  await expect(button(page,"Add to Bench press · 1 set")).toBeVisible();
  await page.getByRole("button",{name:/^Bench press.*3 sets/}).click();
  await button(page,"Add to Bench press · 3 sets").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const data = await snapshot(page);
  expect(data.foodBreaks).toMatchObject([{ id: "pause", revision: 1 }]);
  expect(data.sets.filter(s=>s.trainingId==="box")).toHaveLength(1);
  expect(data.sets.filter(s=>s.trainingId==="work0")).toHaveLength(4);
  expect(data.sets.filter(s=>s.trainingId==="work1")).toHaveLength(1);
});

test("workout start time is editable and persists across reload", async ({page}) => {
  await button(page,"Start workout").click();
  const time = input(page,"Start time, optional");
  await expect(time).toHaveValue("15:00");
  await time.fill("14:12");
  await expect.poll(async () => (await snapshot(page)).drafts?.[0].startTime).toBe("14:12");
  await page.reload();
  await expect(time).toHaveValue("14:12");
});
