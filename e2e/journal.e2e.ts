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

test("cancel Back keeps a changed weight, then save updates one date", async ({ page }) => {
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
  await page.getByRole("button", { name: "Next day" }).tap();
  await expect(input(page, "Journal date")).toHaveValue("2026-12-27");
  await button(page, "+ Add food").first().click();
  await button(page, "+ Product").click();
  await input(page, "Name").fill("Cottage cheese");
  await input(page, "Calories").fill("150");
  await input(page, "Protein").fill("12");
  await button(page, "Save product").click();
  await input(page, "Portion").fill("200");
  await button(page, "Save food").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await button(page, "+ Add food").first().click();
  await button(page, "+ Recipe").click();
  await input(page, "Name").fill("Casserole");
  await button(page, "+ Add ingredient").click();
  await input(page, "Grams 1").fill("200");
  await input(page, "Cooked yield").fill("150");
  await button(page, "Save recipe").click();
  await input(page, "Portion").fill("75");
  await button(page, "Save food").click();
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
  await page.getByRole("dialog").getByRole("button", { name: "Save activity" }).click();
  await expect(button(page, "Start timer")).toBeVisible();
  const data = await snapshot(page);
  expect(data.trainings).toHaveLength(66);
  expect(data.sets).toHaveLength(776);
  expect(data.sets.filter((row) => row.durationSeconds === 5)).toHaveLength(1);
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
