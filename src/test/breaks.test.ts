import { expect, it } from "vitest";
import { resolveDay, trackingCoverage } from "../lib/nutrition/day-status";
import { nutritionPeriod } from "../lib/stats/overview";
import { addDays } from "../lib/dates";
import { holidayMeals } from "./holiday-fixture";

const today = "2027-01-01";
const start = "2026-12-26";
const holiday = { id: "holiday", start: "2026-12-31", end: "2027-01-02", exceptions: [], revision: 1 };
const filter = { today, all: false, incomplete: new Set(["2026-12-30"]), breaks: [holiday] };

it("keeps the recorded breakfast separate from the sample and goal count", () => {
  const meals = holidayMeals();
  const report = (all = false, from = start) => nutritionPeriod(meals, 150, from, today, { ...filter, all });
  const full = report();
  expect(full).toMatchObject({
    meanKcal: 2200,
    meanProtein: 155,
    reached: 2,
    proteinDays: 2,
    tracking: {
      completed: 6,
      full: 2,
      partial: 1,
      paused: 1,
      empty: 2,
      percent: 33,
      limited: true,
    },
  });
  const every = report(true);
  expect(every.tracking).toEqual(full.tracking);
  expect(every.meanKcal).toBeCloseTo(4774 / 3);
  expect(every.meanProtein).toBeCloseTo(341.6 / 3);
  expect(every).toMatchObject({ reached: 2, proteinDays: 3 });
  expect(report(true, "2026-12-28")).toMatchObject({
    meanKcal: 1337,
    meanProtein: 95.8,
    tracking: { percent: 25 },
  });
  meals.push({ ...meals[3], date: today, id: "today" });
  expect(report().totals.protein).toBeCloseTo(380.8);
  expect(report().totals.kcal).toBe(5282);
  expect(report(true).meanKcal).toBe(every.meanKcal);
  expect(report().tracking).toEqual(full.tracking);
  meals[0].snapshot.protein = null;
  expect(report()).toMatchObject({ meanProtein: 160, proteinDays: 1, meanKcal: 2200, energyDays: 2 });
  meals[0].snapshot.protein = 0;
  expect(report()).toMatchObject({ meanProtein: 80, proteinDays: 2, reached: 1 });
});

it.each([
  [0, 0, null, false],
  [3, 0, 0, true],
  [3, 1, 33, true],
  [2, 1, 50, false],
  [201, 100, 50, true],
] as const)(
  "checks coverage of %i finished dates and %i full dates before rounding",
  (length, count, percent, limited) => {
    const from = addDays(today, -length);
    const logged = new Set(Array.from({ length: count }, (_, i) => addDays(from, i)));
    expect(trackingCoverage(from, today, { today, all: true, incomplete: new Set() }, logged)).toMatchObject({
      completed: length,
      full: count,
      limited,
      percent,
    });
  },
);

it("resolves empty overrides before automatic states across calendar boundaries", () => {
  expect(resolveDay(today, today, false, filter)).toBe("Not tracking");
  expect(resolveDay("2026-12-30", today, false, filter)).toBe("Incomplete");
  expect(resolveDay(today, today, false, { ...filter, breaks: [] })).toBe("No data");
  expect(resolveDay(today, today, true, { ...filter, breaks: [] })).toBe("In progress");
  expect(
    resolveDay(holiday.start, today, true, {
      ...filter,
      breaks: [{ ...holiday, exceptions: [holiday.start] }],
    }),
  ).toBe("Included");
  for (const date of ["2024-02-28", "2026-03-28", "2026-10-24"]) {
    const end = addDays(date, 2);
    expect(
      trackingCoverage(date, end, { ...filter, breaks: [{ ...holiday, start: date, end }] }, new Set()),
    ).toMatchObject({ paused: 3, completed: 3 });
  }
  expect(nutritionPeriod(holidayMeals(), null, today, holiday.end, filter)).toMatchObject({
    reached: null,
    meanProtein: null,
    tracking: { percent: null },
  });
});
