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
        ["Eggs", 110, 140, 12, 0.5, 10],
        ["Milk", 200, 50, 3.2, 4.8, 2],
        ["Yogurt", 150, 80, 8, 7.5, 2],
      ].map(([name, usual, kcal, protein, carbs, fat], i) => ({
        ...blankFood("product", name),
        usual,
        nutrients: { kcal, protein, carbs, fat },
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
    await expect(page.getByRole("dialog").getByRole("status")).toContainText(food + " · ");
    expect(await milk.boundingBox()).toEqual(before);
  }
  await expect(page.getByText("374 kcal", { exact: true })).toBeAttached();
  await button(page, "Undo").click();
  await expect(page.getByText("Addition undone.").first()).toBeVisible();
  expect(await milk.boundingBox()).toEqual(before);
  await button(page, "Close").click();
  await expect(page.getByText("254 kcal", { exact: true })).toBeVisible();
  await expect(page.getByText("19.6 / 150 g")).toBeVisible();
});

test("repeat previews a changed breakfast and reverses the whole copy", async ({ page }) => {
  await page.evaluate(async (path) => {
    const { db } = await import(path);
    const bake = {
      ...(await db.foods.toArray())[0],
      id: "bake",
      name: "Bake",
      basis: "g",
      usualUnit: "g",
      unit: "",
      gramsPerUnit: null,
      nutrients: { protein: 15, kcal: 168, carbs: 13, fat: 6.2 },
    };
    await db.foods.add(bake);
    await db.foodVersions.add(bake);
    await db.foodLog.add({
      id: "old",
      date: "2026-12-29",
      section: "Breakfast",
      ref: bake.id,
      sourceVersion: 1,
      snapshot: bake.nutrients,
      name: bake.name,
      grams: 250,
      createdAt: new Date().toISOString(),
      batch: null,
      revision: 1,
    });
  }, "/src/lib/db/db.ts");
  const read = () =>
    page.evaluate(async (path) => (await import(path)).db.foodLog.toArray(), "/src/lib/db/db.ts");
  await button(page, "No data").click();
  await page.getByRole("radio", { name: /^Not tracking/ }).check();
  await button(page, "Done").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const original = await read();
  const repeat = button(page, "Repeat yesterday’s breakfast");
  await repeat.click();
  await button(page, "Cancel").click();
  expect(await read()).toEqual(original);
  await repeat.click();
  await page.getByLabel("Bake portion", { exact: true }).fill("150");
  await button(page, "Add item").click();
  await page.getByRole("button", { name: /^Milk/ }).click();
  await expect(page.getByText("352 kcal", { exact: true })).toBeVisible();
  await expect(page.getByText("28.9 g protein", { exact: true })).toBeVisible();
  expect(await read()).toEqual(original);
  await button(page, "Add 2 items to Breakfast").click();
  await expect(repeat).toHaveCount(0);
  expect(await read()).toHaveLength(3);
  await button(page, "Undo").click();
  await expect(repeat).toBeVisible();
  await expect(button(page, "Not tracking")).toBeVisible();
  expect(await read()).toEqual(original);
});

test("marked days stay visible across filters, reload and automatic rollover", async ({ page }) => {
  await button(page, "Add to Breakfast").click();
  await button(page, "Add Milk usual portion").click();
  await expect(page.getByText("Added · 200 ml")).toBeVisible();
  await button(page, "Close").click();
  await button(page, "In progress").click();
  await page.getByRole("radio", { name: /^Incomplete/ }).click();
  await button(page, "Done").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.clock.setFixedTime(new Date(2026, 11, 31, 9));
  await page.goto("/#/progress/nutrition?range=1W");
  await page.reload();
  await expect(page.getByText("— g avg")).toBeVisible();
  await expect(page.getByText(/30.12.2026 · Incomplete/)).toBeVisible();
  await button(page, "All logged").click();
  await expect(page.getByText("6.4 g avg")).toBeVisible();
  await page.getByText(/30.12.2026 · Incomplete/).click();
  await button(page, "Incomplete").click();
  await page.getByRole("radio", { name: /^Automatic/ }).click();
  await button(page, "Done").click();
  await expect(button(page, "Included")).toBeVisible();
});

async function seedDish(page: Page) {
  await page.evaluate(async (path) => {
    const { db } = await import(path);
    const food = {
      ...(await db.foods.toArray())[0],
      id: "dish",
      name: "Bake",
      kind: "manual",
      basis: "g",
      usualUnit: "g",
      unit: "",
      gramsPerUnit: null,
      nutrients: { protein: 15, kcal: 168, carbs: 13, fat: 6.2 },
    };
    await db.foods.add(food);
    await db.foodVersions.add(food);
    await db.foodLog.bulkAdd(
      [250, 150].map((grams, i) => ({
        id: "row" + i,
        date: "2026-12-29",
        section: i ? "Lunch" : "Breakfast",
        ref: food.id,
        sourceVersion: 1,
        snapshot: food.nutrients,
        name: food.name,
        grams,
        createdAt: new Date().toISOString(),
        batch: null,
        revision: 1,
      })),
    );
  }, "/src/lib/db/db.ts");
  await page.goto("/#/food?date=2026-12-29");
  await expect(page.getByText("672 kcal", { exact: true })).toBeVisible();
}

test("one editor reviews linked dates, saves once and restores the original after reload", async ({
  page,
}) => {
  await seedDish(page);
  await button(page, "Library").click();
  await page.getByRole("button", { name: /^Bake/ }).click();
  await button(page, "Edit").click();
  await page.getByLabel("Calories", { exact: true }).fill("180");
  await page.getByLabel("Name", { exact: true }).fill("Bake II");
  await button(page, "Review changes").click();
  await expect(page.getByText(/672 → 720/)).toBeVisible();
  await button(page, "Save and update all").click();
  await expect(page.getByText("2 entries updated.")).toBeVisible();
  await expect(page.getByText(/Saved 30.12.2026/)).toBeVisible();
  await button(page, "Close").click();
  await page.reload();
  await button(page, "Journal").click();
  await expect(page.getByText("720 kcal", { exact: true })).toBeVisible();
  await button(page, "Library").click();
  await page.getByRole("button", { name: /^Bake II/ }).click();
  await page.getByRole("button", { name: /^Change history/ }).click();
  await expect(page.getByText(/Day total · 672 → 720/)).toBeVisible();
  await button(page, "Undo").click();
  await expect(page.getByText(/Reverted on/)).toBeVisible();
  await expect(page.getByText("Previous values restored.")).toBeVisible();
  await button(page, "Close").click();
  await button(page, "Journal").click();
  await expect(page.getByText("672 kcal", { exact: true })).toBeVisible();
});

test("unit changes preserve the resolved amount through steps, blur and reload", async ({ page }) => {
  await button(page, "Add to Breakfast").click();
  await page.getByRole("button", { name: /^Eggs/ }).first().click();
  await button(page, "Grams").click();
  await button(page, "100").click();
  const field = page.getByLabel("Portion", { exact: true });
  for (let i = 0; i < 10; i++) {
    await button(page, "Pieces").click();
    await expect(field).toHaveValue("1.82");
    await field.focus();
    await field.blur();
    await button(page, "Grams").click();
    await expect(field).toHaveValue("100");
  }
  await button(page, "Pieces").click();
  await button(page, "Increase Portion").click();
  await expect(field).toHaveValue("2.32");
  await expect(page.getByText(/127.5 g ·/)).toBeVisible();
  await button(page, "Decrease Portion").click();
  await expect(page.getByText("140 kcal", { exact: true })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Add to Breakfast", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await page.getByRole("button", { name: /^Eggs/ }).first().click();
  await button(page, "Grams").click();
  await expect(field).toHaveValue("100");
});

test("repeat crosses New Year and edits only the copy", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 31, 10));
  await page.reload();
  await button(page, "Add to Breakfast").click();
  for (const food of ["Milk", "Eggs", "Yogurt"]) {
    await button(page, "Add " + food + " usual portion").click();
    await expect(button(page, "Undo")).toBeEnabled();
  }
  await button(page, "Close").click();
  await expect(page.getByText("374 kcal", { exact: true })).toBeVisible();
  await page.clock.setFixedTime(new Date(2027, 0, 1, 10));
  await page.reload();
  await button(page, "Repeat yesterday’s breakfast").click();
  await expect(page.getByText(/^Was /)).toHaveCount(0);
  await page.getByLabel("Eggs portion", { exact: true }).fill("1");
  await expect(page.getByText("Was 2 pcs")).toBeVisible();
  await expect(page.getByText("297 kcal", { exact: true })).toBeVisible();
  await expect(page.getByText("25 g protein", { exact: true })).toBeVisible();
  await button(page, "Add 3 items to Breakfast").click();
  await expect(page.getByText("297 kcal", { exact: true })).toBeVisible();
  await button(page, "Undo").click();
  await expect(button(page, "Repeat yesterday’s breakfast")).toBeVisible();
});

for (const save of [true, false]) {
  test(
    "portion survives editing the source and reload before " + (save ? "save" : "cancel"),
    async ({ page }) => {
      await seedDish(page);
      await page.getByRole("button", { name: /^Bake 150/ }).click();
      const field = page.getByLabel("Portion", { exact: true });
      await field.fill("200");
      await expect(page.getByText("336 kcal", { exact: true })).toBeVisible();
      await button(page, "Edit source").click();
      await page.getByLabel("Calories", { exact: true }).fill("180");
      await button(page, "Review changes").click();
      await button(page, "Back to edit").click();
      await button(page, "Review changes").click();
      await button(page, "Save and update all").click();
      await expect(field).toHaveValue("200");
      await expect(page.getByText("360 kcal", { exact: true })).toBeVisible();
      await expect(field).toBeFocused();
      await page.reload();
      await expect(field).toHaveValue("200");
      await expect(page.getByText("360 kcal", { exact: true })).toBeVisible();
      await button(page, save ? "Save entry" : "Cancel").click();
      await expect(page.getByText(save ? "810 kcal" : "720 kcal", { exact: true })).toBeVisible();
      const result = await page.evaluate(async (path) => {
        const { db } = await import(path);
        return [await db.foodLog.get("row1"), await db.portionDrafts.count()];
      }, "/src/lib/db/db.ts");
      expect(result).toMatchObject([{ grams: save ? 200 : 150, section: "Lunch", date: "2026-12-29" }, 0]);
    },
  );
}

test("undoing a source keeps unsaved fields, even incomplete input", async ({ page }) => {
  await seedDish(page);
  await button(page, "Included").click();
  await page.getByRole("radio", { name: /^Not tracking/ }).check();
  await button(page, "Done").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: /^Bake 150/ }).click();
  const field = page.getByLabel("Portion", { exact: true });
  await field.fill("2,");
  await button(page, "Edit source").click();
  await button(page, "Cancel").click();
  await expect(field).toHaveValue("2,");
  await expect(button(page, "Save entry")).toBeDisabled();
  await field.fill("200");
  await button(page, "Edit source").click();
  await page.getByLabel("Calories", { exact: true }).fill("180");
  await button(page, "Review changes").click();
  await button(page, "Save and update all").click();
  const feedback = page.getByRole("dialog").getByRole("status").filter({ hasText: "Source updated" });
  await expect(feedback).toHaveText("Source updated · 2 entries");
  await expect(field).toBeFocused();
  await expect(page.getByText("360 kcal", { exact: true })).toBeVisible();
  const undo = button(page, "Undo");
  await expect(undo).toBeEnabled();
  expect((await undo.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await undo.click();
  await expect(page.getByText("Correction undone")).toBeVisible();
  await expect(undo).toHaveCount(0);
  await expect(field).toHaveValue("200");
  await expect(field).toBeFocused();
  await expect(page.getByText("336 kcal", { exact: true })).toBeVisible();
  await expect(button(page, "Save entry")).toBeEnabled();
  expect(await page.evaluate(async (path) => {
    const { db } = await import(path);
    return (await db.corrections.toArray()).filter((r: { undone: boolean }) => r.undone).length;
  }, "/src/lib/db/db.ts")).toBe(1);
  await button(page, "Cancel").click();
  await expect(button(page, "Not tracking")).toBeVisible();
  await expect(page.getByText("672 kcal", { exact: true })).toBeVisible();
});

test("the entire macro legend opens the selected day and keeps label calories", async ({ page }) => {
  await button(page, "Add to Breakfast").click();
  for (const food of ["Milk", "Eggs", "Yogurt"]) {
    await button(page, "Add " + food + " usual portion").click();
    await expect(button(page, "Undo")).toBeEnabled();
  }
  await button(page, "Close").click();
  await page.getByText("C 21.4 g", { exact: true }).click();
  const sheet = page.getByRole("dialog");
  for (const value of ["30.12.2026", "374 kcal", "33.8%", "22.9%", "43.3%"])
    await expect(sheet.getByText(value, { exact: true })).toBeVisible();
  await button(page, "Done").click();
  await expect(button(page, "How macro energy is calculated")).toBeFocused();
});

test("rapid quick add preserves the ranked list, announces context and writes once", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await button(page, "Add to Breakfast").click();
  const add = button(page, "Add Yogurt usual portion");
  await add.waitFor();
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
  const before = await add.boundingBox();
  await add.evaluate((node: HTMLButtonElement) => {
    node.click();
    node.click();
  });
  await expect(page.getByText("Added · 150 g")).toBeVisible();
  await expect(page.getByRole("dialog").getByRole("status")).toContainText(
    "Yogurt · 150 g added to Breakfast · 30.12.2026",
  );
  expect(await add.boundingBox()).toEqual(before);
  expect(
    await page.evaluate(async (path) => (await import(path)).db.foodLog.count(), "/src/lib/db/db.ts"),
  ).toBe(1);
});

test("date shortcuts preserve day status and return to today", async ({ page }) => {
  await expect(button(page, "Go to today")).toHaveCount(0);
  await button(page, "Previous day").click();
  await expect(page.getByLabel("Journal date")).toHaveValue("2026-12-29");
  await button(page, "Go to today").click();
  await expect(page.getByLabel("Journal date")).toHaveValue("2026-12-30");
  await expect(button(page, "Go to today")).toHaveCount(0);
});

test("a changed or deleted entry cannot silently overwrite a recovered draft", async ({ page }) => {
  await seedDish(page);
  await page.getByRole("button", { name: /^Bake 150/ }).click();
  const amount = page.getByLabel("Portion", { exact: true });
  await amount.fill("200");
  await button(page, "Edit source").click();
  await button(page, "Cancel").click();
  await page.evaluate(async (path) => {
    const { db } = await import(path);
    await db.foodLog.update("row1", { grams: 175, revision: 2 });
  }, "/src/lib/db/db.ts");
  await expect(page.getByText(/Saved entry changed/)).toContainText("175 g");
  await expect(button(page, "Save entry")).toBeDisabled();
  await page.evaluate(async (path) => {
    const { db } = await import(path);
    await db.foodLog.delete("row1");
  }, "/src/lib/db/db.ts");
  await page.reload();
  await expect(amount).toHaveValue("200");
  await button(page, "Save as new entry").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const result = await page.evaluate(async (path) => {
    const { db } = await import(path);
    return [await db.foodLog.get("row1"), await db.foodLog.count(), await db.portionDrafts.count()];
  }, "/src/lib/db/db.ts");
  expect(result).toEqual([undefined, 2, 0]);
  await expect(page.getByText("756 kcal", { exact: true })).toBeVisible();
});

for (const keepCount of [true, false]) {
  test("a change from 55 to 60 g per piece preserves " + (keepCount ? "count" : "mass"), async ({ page }) => {
    await button(page, "Add to Breakfast").click();
    await button(page, "Add Eggs usual portion").click();
    await expect(page.getByRole("dialog").getByRole("status")).toContainText("Eggs");
    await button(page, "Close").click();
    await page.getByRole("button", { name: /^Eggs/ }).first().click();
    await button(page, "Edit source").click();
    await page.getByLabel("Weight per piece", { exact: true }).fill("60");
    await button(page, "Save changes").click();
    await expect(page.getByText("Amount per piece changed")).toBeVisible();
    await expect(button(page, "Save entry")).toBeDisabled();
    await page.reload();
    await page.getByRole("button", { name: keepCount ? /^Keep 2 pcs/ : /^Keep 110 g/ }).click();
    if (!keepCount) {
      await button(page, "Pieces").click();
      await expect(page.getByLabel("Portion", { exact: true })).toHaveValue("1.83");
    }
    await button(page, "Save entry").click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    const entries = await page.evaluate(async (path) => {
      const { db } = await import(path);
      return db.foodLog.toArray();
    }, "/src/lib/db/db.ts");
    expect(entries).toMatchObject([{ grams: keepCount ? 120 : 110, measurement: { factor: 60 } }]);
  });
}

test("six long meal items keep their actions reachable on a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addStyleTag({ content: "html { font-size: 125% }" });
  await page.evaluate(async (path) => {
    const { db } = await import(path);
    const yogurt = (await db.foods.toArray()).find((food: { name: string }) => food.name === "Yogurt");
    const rows = Array.from({ length: 6 }, (_, index) => ({
      id: "yogurt" + index,
      name: "Greek yogurt with vanilla, roasted almonds and blueberries " + index,
      date: "2026-12-29",
      section: "Breakfast",
      ref: yogurt.id,
      sourceVersion: 1,
      snapshot: yogurt.nutrients,
      grams: 150,
      createdAt: new Date(2026, 11, 29, 8, index).toISOString(),
      batch: null,
      revision: 1,
    }));
    await db.foodLog.bulkAdd(rows);
  }, "/src/lib/db/db.ts");
  await button(page, "Repeat yesterday’s breakfast").click();
  const dialog = page.getByRole("dialog");
  const save = button(page, "Add 6 items to Breakfast");
  await expect(save).toBeInViewport({ ratio: 1 });
  const last = dialog.getByRole("textbox", { name: /blueberries 5 portion$/ });
  await last.scrollIntoViewIfNeeded();
  await last.fill("125,5");
  await expect(last).toHaveValue("125,5");
  await expect(save).toBeEnabled();
  await expect(save).toBeInViewport({ ratio: 1 });
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await button(page, "Cancel").click();
  await expect(button(page, "Repeat yesterday’s breakfast")).toBeVisible();
});
