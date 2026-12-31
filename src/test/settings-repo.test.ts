import { beforeEach, describe, expect, it } from "vitest";
import { getSettings, setAppearance, setProteinGoal, setGoalWeight, setLastExportAt } from "../lib/db";
import { resetDatabase } from "./db-test-utils";

describe("settings repository", () => {
  beforeEach(resetDatabase);

  it("preserves appearance when a protein goal is invalid", async () => {
    await setAppearance("dark");
    await expect(setProteinGoal(-1)).rejects.toThrow();
    expect(await getSettings()).toMatchObject({ appearance:"dark", proteinGoal:null });
  });

  it("returns defaults when nothing is stored", async () => {
    expect(await getSettings()).toEqual({ nutritionRange:"1W",weightRange:"1M",exerciseRange:"3M",presets:[],proteinGoal:null,appearance:"system", goalWeightKg: null, lastExportAt: null });
  });

  it("stores and clears the goal weight", async () => {
    await setGoalWeight(80);
    await setLastExportAt("2026-10-19T08:00:00.000Z");

    expect(await getSettings()).toEqual({
      nutritionRange:"1W",weightRange:"1M",exerciseRange:"3M",presets:[],proteinGoal:null,appearance:"system", goalWeightKg: 80,
      lastExportAt: "2026-10-19T08:00:00.000Z",
    });

    await setGoalWeight(null);
    expect((await getSettings()).goalWeightKg).toBeNull();
  });

  it("rejects a non-positive goal weight", async () => {
    await expect(setGoalWeight(-1)).rejects.toMatchObject({ code: "invalid_input" });
  });
});
