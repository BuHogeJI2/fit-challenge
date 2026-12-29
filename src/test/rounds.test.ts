import { beforeEach, expect, it } from "vitest";
import {
  nextInterval, samePreset, defaults,
  totalSeconds,
  readFrame,
  cue,
  elapsedAt,
  readClock,
  clockText,
  validPresets,
} from "../lib/timer/rounds";
import { savePresets } from "../lib/db";
import { resetDatabase } from "./db-test-utils";
import { exportData, parseBackup, serializeBackup, restoreBackup } from "../lib/backup";

beforeEach(resetDatabase);
it("handles phase boundaries, delayed checks, pause and no final rest", () => {
  expect(totalSeconds(defaults)).toBe(1380);
  expect(readFrame(defaults, 9999)).toMatchObject({ stage: "Prepare", left: 1 });
  const first = readFrame(defaults, 10000);
  expect(first).toMatchObject({ stage: "Work", left: 180, round: 1 });
  const warning = readFrame(defaults, 180000);
  expect(cue(first, warning, defaults)).toBe("Warning");
  expect(cue(warning, warning, defaults)).toBeNull();
  const late = readFrame(defaults, 503000);
  expect(late).toMatchObject({ stage: "Work", round: 3, left: 167 });
  expect(cue(warning, late, defaults)).toBe("Work");
  expect(readFrame(defaults, 1390000)).toEqual({ stage: "Complete", round: 6, left: 0 });
  expect(readFrame({ ...defaults, rest: 0 }, 190000)).toEqual({ stage: "Work", round: 2, left: 180 });
  expect(elapsedAt({ elapsed: 1000, since: null }, 99999)).toBe(1000);
  expect(elapsedAt({ elapsed: 1000, since: 99900 }, 99999)).toBe(1099);
  expect(clockText(readClock("3:05"))).toBe("03:05");
  expect(Number.isNaN(readClock("1:60"))).toBe(true);
});

it("validates and exports round presets", async () => {
  await savePresets([defaults]);
  const file = await exportData();
  expect(validPresets([defaults, { ...defaults, name: " bag " }])).toBe(false);
  expect(validPresets([{ ...defaults, rounds: 1.5 }])).toBe(false);
  expect(validPresets([{ ...defaults, rest: 0 }])).toBe(true);
  const parsed = parseBackup(serializeBackup(file));
  if (!parsed.ok) throw Error(parsed.errors.join());
  await restoreBackup(parsed.data);
  expect((await exportData()).data).toEqual(file.data);
});

it("separates preparation from eligible time and never announces a trailing break",()=>{
  expect(totalSeconds(defaults)+defaults.prepare).toBe(1390);
  expect(nextInterval(defaults,readFrame(defaults,0))).toBe("Work 03:00");
  expect(nextInterval(defaults,readFrame(defaults,10000))).toBe("Rest 01:00");
  expect(nextInterval(defaults,readFrame(defaults,1389999))).toBe("Finish");
  expect(nextInterval(defaults,readFrame(defaults,1390000))).toBeNull();
  const continuous={...defaults,rest:0};
  expect(nextInterval(continuous,readFrame(continuous,10000))).toBe("Work 03:00");
  expect(samePreset(defaults,continuous)).toBe(false);
  expect(cue(readFrame(defaults,175000),readFrame(defaults,183000),defaults)).toBeNull();
});
