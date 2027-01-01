# Fit v2.8.0 plan — nutrition breaks and tracking coverage

## Overview

A holiday breakfast can lower an average as if it were a full day of food.
Fit should keep the breakfast, let the user pause tracking and show which
dates contributed to each number. This is one release covering all five
decisions in Fit Mobile UX Handoff v4, dated 01.01.2027.

Every journal date, including an empty one, gets a status selector. A pause
can last one day or span several dates. Logging stays available. Today hides
nutrition goals during a break and shows when tracking resumes. A pause
excludes that date from both averages and goal counts. Recorded totals
still include the food. Coverage shows the fraction of completed dates
with a full log, including breaks in the denominator.

Existing records, incomplete flags, drafts and backups must survive the
upgrade. Weight, training and the timer remain available throughout a break.

1. **Recovery baseline** — capture existing behavior and reproducible test data.
2. **Day rules and reporting** — give every view the same calendar and calculation rules.
3. **Storage and backups** — preserve existing data and store reversible breaks offline.
4. **Coverage and charts** — show counted dates, gaps, pauses and recorded totals.
5. **Journal and Today** — offer a one-day pause on any selectable date.
6. **Weekly overview** — compare matching periods with independent coverage.
7. **Training destinations** — identify the same session consistently across screens.
8. **Correction feedback** — keep Undo beside the message and preserve the draft.
9. **Multi-day breaks** — schedule, merge, edit and end a break early.
10. **Release verification** — verify the upgrade, mobile experience and offline recovery.

## Execution details

### Context

Start from v2.7.0 (`efe657e`). The written behavior on handoff pages 2–15
takes precedence over sample screens. The 18 concepts use 390 × 844 CSS px.
Use the rules and fixtures below even when the original PDF is unavailable.

- `src/components/food-journal/food-journal.tsx` hides `DayStatus` without
  rows. `src/lib/db/food-days.repo.ts` also requires a food entry.
  `src/lib/nutrition/day-status.ts` gives today priority over a manual flag.
- `src/components/food-journal/food-summary.tsx` serves both Journal and
  `src/components/today/today.tsx`. It reads entries and the protein goal.
- `src/lib/stats/overview.ts` builds `nutritionPeriod` from food dates.
  Its current `coverage` is the window length. `periodOverview` delegates
  to it. `src/components/insights/insights.tsx` derives additional counts
  and hides charts without entries. `daily-plot.tsx` already supports
  calendar selection, stripes, pointer gestures and keyboard inspection.
- Dexie 10 stores manual flags in `foodDays` and edits in `portionDrafts`.
  JSON 11 is the current export format. The parser accepts versions 1–11.
  Replacement and wipe use shared table lists and a data generation check.

### Non-goals

Keep the five destinations, English UI, local-only storage and existing
React, TypeScript, Dexie and Tailwind stack. No account, scheduled job,
reminder service or new dependency is needed. Keep weight first on Today.
Preserve exact unit conversion, meal repeat and grouped Undo, history,
exercise filters, workout recovery and timer behavior.

### Decisions and rationale

**Calendar and reporting (1C, 4C, pages 7–11).** Resolve a local date before
calculating metrics. A log-only query loses empty pauses. Give each date one
status and keep nutrient completeness separate. Never infer intent from
calories, missing labels or holidays.

| Status | Full days | All logged | Recorded totals | Completed coverage |
|---|---|---|---|---|
| Included | Yes | Yes | Yes | Numerator and denominator |
| In progress | No | Yes | Yes | Outside |
| Incomplete | No | Yes | If logged | Denominator only |
| Not tracking | No | No | If logged | Denominator only |
| No data | No | No | No | Denominator only |

- Only dates strictly before today enter coverage, regardless of manual
  status. Future dates have no report values. For Automatic, an empty date
  has No data, a logged today is In progress and a logged past day is Included.
- Each average uses the sum and count of eligible dates with a known daily
  value for that metric. A known zero counts. Retain the existing partial
  subtotal indicator if a label is missing. Exclude that incomplete metric
  from the mean and goal denominator. Other metrics remain independent.
  Show a dash and explanation for an empty sample. Round only for display.
- Count protein hits at or above the goal. Hide all goal results without a
  goal. Raw totals and macro shares use recorded food across both filters,
  including paused dates. Label partial amounts and never infer missing macros.
  Count distinct dates with entries separately from eligible dates.
- Coverage stays fixed across filters. Show a neutral **Limited data** hint
  only when completed dates exist and twice the full count is below the
  completed count. At zero completed dates show **No completed days yet**
  without a percentage. Keep the calendar span separate from coverage.

**Reversible breaks (2C, 3C, pages 3–5 and 14).** Keep existing
`{ date, incomplete: true }` rows as the underlying manual status. Add
`foodBreaks` with a stable ID, inclusive start and end keys, revision and
date exceptions. Represent a one-day pause with equal bounds. This avoids
expanding a holiday into daily writes or overwriting prior flags.

1. Resolve an explicit exception first, then a covering break, then the
   underlying Incomplete flag, then Automatic. Preserve an explicit
   Automatic exception inside a break, even if the date has no food.
2. An explicit day edit applies only to its date. Keep the chosen base
   status when the break later releases that date. Choosing Not tracking
   again removes the exception. Ending a break restores untouched prior
   flags. Choosing Automatic explicitly clears the flag for that date.
3. Preview all intersecting intervals and the combined inclusive range.
   Merge only on confirmation, retain exceptions and leave adjacent,
   unrelated plans separate. Editing releases removed dates. Resume today
   truncates only the active break through yesterday or removes it if no
   past portion remains. Preserve all earlier paused dates.
4. Use `getDateKey`, `parseDateKey`, `addDays`, `differenceInDays` and
   `useToday` from `src/lib/dates/`. Derive the next tracking date from
   effective statuses. Re-evaluate on launch, midnight, foreground and
   local date changes after travel. Never shift stored meal keys.
5. Re-read all affected flags, revisions, overlaps and the data generation
   inside one read-write transaction. Reject stale previews and retain
   form input for review or retry. A failed operation leaves all tables
   unchanged. A background timer must never be required to end a break.

**Design system (2C, 4C, 5C).** Follow `docs/design-style-guide.md` and
`STYLE_GUIDE.md`. Reuse semantic tokens in `src/index.css`, component-local
styles and types, sheets, fields, buttons and segmented controls. Pair
status text with a chevron, stripes or a pause glyph. Keep warnings quiet
in both themes. Reuse a compact coverage control and detail sheet across
reports. Use tabular digits, 8/12/16 spacing, 44 × 44 px targets and wrapping
labels. Reflow the date row on narrow screens. Keep keyboard focus, sticky
actions, safe areas, reduced motion and screen-reader announcements intact.

### Assumptions

- For the All range, start at the earliest relevant food entry, manual
  status or break on or before the chosen end. With no history use the end
  date. Avoid allocating one database record per calendar day.
- Use the existing navigation and return-state helpers. Keep status edits
  in the current flow. A future break can be reviewed and edited from Day
  status without enabling future food logging.
- Ship one v2.8.0 release after all phases. Suggested commits describe
  boundaries. Publishing requires separate authorization.

### Verification for every phase

Run `pnpm lint`, `pnpm typecheck`, `pnpm test --maxWorkers=4` and
`pnpm build`. Run the affected Playwright files with
`pnpm test:browser e2e/food.e2e.ts e2e/journal.e2e.ts --workers=3` and
the full browser suite after integration. Playwright starts Vite on port
4183. Use disposable profiles and synthetic records throughout. Never open
the owner's browser data. Review the diff, update affected documentation
and inspect each changed screen against the corresponding handoff pages
before closing the phase. Leave no unconnected controls.

### Acceptance fixture

Freeze local today at 01.01.2027. Use a 150 g protein goal. Reset the
fixture between scenarios. All dates in the table are local.

| Date | Mode or status | kcal | Protein (g) |
|---|---|---:|---:|
| 26.12.2026 | No data | — | — |
| 27.12.2026 | Included | 2,100 | 150 |
| 28.12.2026 | No data | — | — |
| 29.12.2026 | Included | 2,300 | 160 |
| 30.12.2026 | Incomplete | 374 | 31.6 |
| 31.12.2026 | Not tracking | 254 | 19.6 |
| 01.01.2027 | Not tracking | — | — |

| Window and filter | Mean kcal | Mean protein (g) | Goal hits | Coverage |
|---|---:|---:|---:|---:|
| Rolling 1W, Full days | 2,200 | 155 | 2/2 | 2/6 · 33% |
| Rolling 1W, All logged | 1,591 | 113.9 | 2/3 | 2/6 · 33% |
| Monday to today, Full days | 2,300 | 160 | 1/1 | 1/4 · 25% |
| Monday to today, All logged | 1,337 | 95.8 | 1/2 | 1/4 · 25% |

Recorded 1W totals are 5,028 kcal and 361.2 g over four food dates.
Adding 254 kcal and 19.6 g today changes only the totals to 5,282 kcal
and 380.8 g over five dates. In a separate Full days case, removing the
protein label on 27.12 gives 160 g over one date. A known zero gives 80 g
over two dates. Calories remain 2,200 over two dates in both cases.

### Phases

#### Phase 1 — Recovery baseline

- **Goal** — make the previous release and the handoff examples reproducible.
- **Changes** — extend the synthetic fixtures beside `src/test/legacy-food-fixture.ts`
  and `src/test/redesign-fixture.ts`. Add baseline assertions in
  `food-recovery.test.ts`, `period-review.test.ts` and the relevant browser
  tests. Capture a v2.7.0 export with linked food versions, an incomplete
  date, corrections, pinned and archived items, both kinds of drafts,
  preferences, weight, same-day sessions and ordered sets.
- **Verify** — restore the JSON 11 fixture to an isolated profile, compare
  every persisted field except export metadata and capture the starting UI.
- **Done when** — legacy behavior passes on the existing release and the
  fixture can be reset independently. No failing future assertions land.
- **Commit** — `test: capture nutrition reporting and recovery baselines`

#### Phase 2 — Day rules and reporting

- **Goal** — produce one daily result for every consumer.
- **Changes** — extend `src/lib/nutrition/day-status.ts` and `food.types.ts`.
  Refactor `nutritionPeriod` and `periodOverview` in `src/lib/stats/overview.ts`.
  Separate calendar span, coverage, metric counts, raw totals, chart
  observations and inclusion. Keep existing consumers compatible while
  the new inputs are dormant. Use date arithmetic for long empty stretches.
- **Verify** — use `src/test/period-review.test.ts` and `dates.test.ts`.
  Assert every fixture row, both filters, zero and missing nutrients, no
  goal and coverage 0/0, 0/3, 1/3 and 1/2. Only 0/3 and 1/3 warn. Include
  leap day, year rollover, daylight-saving changes and an all-empty range.
- **Done when** — the same inputs yield the same metric samples across
  reports and a pause never affects weight, activity or training counts.
- **Commit** — `feat: resolve nutrition day status and calculate tracking coverage`

#### Phase 3 — Storage and backups

- **Goal** — persist status independently of food without rewriting history.
- **Changes** — add the break store in Dexie 11 in `src/lib/db/db.ts`.
  Extend `food-days.repo.ts` with transactional date and range operations.
  Keep the legacy flag shape. Update `src/lib/backup/backup.ts`,
  `backup.types.ts`, `parse-backup.ts` and Settings import counts together.
  JSON 12 includes breaks and exceptions. Preserve the exact readers for
  versions 1–11. Include the store in export, replacement and wipe. Document
  the migration and data generation checks in `docs/architecture.md`.
  Wire both reporting views to the same status inputs before enabling writes.
  Keep the existing automatic and incomplete controls working throughout.
- **Verify** — extend `backup.test.ts`, `food-recovery.test.ts` and
  `recovery.test.ts`. Open a populated Dexie 10 database, interrupt an
  upgrade, reopen the original, retry and compare all prior rows. Test
  older backups with and without flags, a JSON 12 round trip, invalid
  bounds, duplicate IDs, overlapping schedules, out-of-range or duplicate
  exceptions, stale tabs, late write failure and failed replacement.
- **Done when** — failed operations preserve records and generation. A
  successful restore replaces all tables together and invalidates stale
  writes. Do not expose scheduling controls until their consuming views work.
- **Commit** — `feat: store reversible nutrition breaks and support version 12 backups`

#### Phase 4 — Coverage and charts

- **Goal** — explain every average, including periods with no recorded food.
- **Changes** — connect the shared daily result to `useDayFilter` and
  `NutritionProgress` in `src/components/insights/insights.tsx`. Update
  `daily-plot.tsx`, `insights.types.ts` and `insights.styles.ts`. Extract
  coverage and recorded totals into focused components. Show completed
  categories and dates, omit empty categories and list today separately.
  Keep totals accessible from both filters and explain the contributions.
- **Verify** — compare pages 8–10. Show solid included bars, striped
  partial days, empty gaps and independent today and selection markers.
  Full days shows a pause marker alone. All logged adds a bar when known.
  Preserve axis scales across filters, the optional dashed target and a
  relevant legend. Inspect either chart by touch and keyboard. Announce
  date, status, value and inclusion. Return from Journal to the same date,
  range, filter and scroll. Test a pause-only period and long All history.
- **Done when** — both charts share selection and show their own counted
  dates. Raw totals reconcile to the fixture with no fabricated observations.
- **Commit** — `feat: show nutrition coverage and distinguish recorded totals from averages`

#### Phase 5 — Journal and Today

- **Goal** — let a user pause and resume one day without changing any meal.
- **Changes** — update `food-journal.tsx`, `day-status.tsx`, `food-summary.tsx`
  and `today/today.tsx` under `src/components/`. Show the status selector on
  every selectable date. Keep date, arrows and Today independent. Offer
  Automatic, Incomplete and Not tracking as one accessible choice group.
  Done saves once. Back and Close discard pending edits. Explain the effect
  of manual status and offer Edit status. Keep existing macro details.
- **Verify** — use `e2e/food.e2e.ts` and `e2e/journal.e2e.ts` against
  pages 3, 4 and 6. Pause today and an empty past date. Add, repeat, edit,
  correct and remove the last food. Keep the pause and refresh all totals.
  Show a restart date or “Tracking resumes tomorrow.” Hide goals, remaining
  amounts and empty totals. Add food keeps the pause. Resume tracking
  restores normal behavior. Test retry, cancellation and local midnight.
- **Done when** — Today remains weight-first, both paused states work and
  clearing a manual status immediately resolves the current log correctly.
- **Commit** — `feat: pause nutrition tracking from the journal and resume from Today`

#### Phase 6 — Weekly overview

- **Goal** — align calendar reports with nutrition progress.
- **Changes** — reuse the coverage control in `Overview`. Keep `calendarBounds`
  and the matched prior interval. Calculate prior coverage separately.
  Use Average calories, Average protein and Average weight with actual
  counts and correct plurals. Omit a delta if either reading is missing.
- **Verify** — check page 11 and the Monday window in the fixture, then
  switch to 4 weeks and Month. Verify clipped prior months, a missing
  weight average, filter changes and unchanged training data.
- **Done when** — the rolling week and the calendar week have their own
  expected coverage, and reports agree for identical date bounds.
- **Commit** — `feat: explain counted dates in weekly nutrition comparisons`

#### Phase 7 — Training destinations

- **Goal** — make a selected training recognizable before saving a set.
- **Changes** — extend `trainingDestination` in `src/lib/stats/training.stats.ts`.
  Reuse it in Training totals, `exercises-screen/training-history.tsx`,
  `exercise-progress`, `exercise-detail-screen` and `set-entry-sheet`.
  Group by local date. Use recorded time, counts, load × reps, duration
  and notes. For identical summaries offer details and a stable short
  reference derived from the ID. Save by the full ID. Preserve Exercise
  and Group views, full history, advanced filters and active draft recovery.
- **Verify** — extend `training-stats.test.ts`, `training-entry.test.tsx`
  and `e2e/journal.e2e.ts`. Seed 29.12 with two Bench press visits at
  70 kg × 8, three sets and one set, plus 60 minutes of Boxing. Check
  2,240 kg × reps and one visit. Test a single match, multiple matches,
  missing times, identical summaries, Repeat and explicit New training.
- **Done when** — multiple matches require a choice. The save label follows
  that choice. Adding to the three-set visit leaves four sets there, one
  in the other and Boxing unchanged.
- **Commit** — `feat: use consistent session labels across training reports and set entry`

#### Phase 8 — Correction feedback

- **Goal** — preserve space and focus for the unfinished portion.
- **Changes** — adapt `food-journal/portion-session.tsx` and `CorrectionUndo`
  in `food-details/change-history.tsx`. Keep the existing repository checks.
  Place the short confirmation and Undo on one line when possible, wrap
  for larger text and announce the result once. Preserve Change history.
- **Verify** — isolate the page 13 case in `e2e/food.e2e.ts`. Edit the
  source from 168 to 180 kcal per 100 g across two linked entries. A saved
  150 g lunch retains an unsaved 200 g draft. Check 360 kcal before Undo,
  336 after, “Correction undone”, no second action and a retained audit
  record. Test stale Undo after another edit and safe recovery after reload.
- **Done when** — the draft, original portion, focus and Save entry remain
  accessible with the keyboard open. Undo never overwrites later changes.
- **Commit** — `fix: keep correction feedback and undo beside the portion draft`

#### Phase 9 — Multi-day breaks

- **Goal** — schedule a break, edit it and return early without losing history.
- **Changes** — add Pause for multiple days below the choices in Day status.
  Reuse the repository in phase 3. Offer Today, Today & tomorrow and Custom
  dates, including past starts and future ends. Preview inclusive day count,
  overlap and restart date. Block reversed ranges. Provide Edit dates,
  Resume today and Keep break. Keep one-day actions short.
- **Verify** — pause 31.12.2026 through 02.01.2027, close the app and reopen
  offline on 03.01. In a fresh run resume on 01.01. Only 31.12 stays paused.
  Exercise cancellation, retry, overlaps, shrinking, extending, a single
  Automatic exception, prior Incomplete, unrelated plans, conflicting
  edits and a time-zone change. Restore a backup mid-break and repeat.
- **Done when** — each confirmed operation is atomic and all views reflect
  the same dates immediately. Restart works without a running app.
- **Commit** — `feat: schedule and revise multi-day nutrition breaks`

#### Phase 10 — Release verification

- **Goal** — verify a single upgrade from v2.7.0 with all v4 behavior enabled.
- **Changes** — complete cross-screen regression tests and update
  `README.md`, `docs/roadmap.md`, `docs/architecture.md`,
  `docs/design-style-guide.md` and `docs/testing.md` where behavior changed.
- **Verify** — run all phase checks and `pnpm test:browser --workers=3`.
  Serve the two production builds successively on the same isolated origin.
  Exercise the service worker update, compare old data, reload offline,
  restore legacy and current backups independently and compare IDs, links,
  quantities, statuses, drafts, totals and settings. Verify correction,
  repeat, training, timer and weight workflows during a pause.
- **Visual checks** — compare pages 3–6 and 9–13 in System, Light and Dark
  at 320, 375, 390, 430 and 512 CSS px. Check desktop, large type, long
  labels, reduced motion, focus return, accessible chart inspection,
  loading, empty and error states. Verify keyboard clearance, safe areas
  and screen-reader output in Safari and the installed iPhone PWA when
  available. Record unverified device behavior separately.
- **Done when** — provide build, device, viewport and outcome for each
  acceptance case. Attach both filters, empty and paused states, early
  resume, session selection and compact Undo. Stop for any unresolved
  data risk. Keep a compatible recovery build for an upgraded database.
  An older client cannot safely reopen a newer Dexie schema.
- **Commit** — `test: verify nutrition breaks across upgrades and offline recovery`

For an authorized release, bump `package.json` to 2.8.0, rerun the gates on
the exact build and use `chore: release v2.8.0`. Verify fast-forward ancestry
and tag availability before publishing. Confirm both remote branches and
the tag resolve to the verified commit.

### Phase dependencies

| Phase | Depends on | Blocks directly | Parallel with | Reason |
|---|---|---|---|---|
| 1 | — | 3, 10 | 2, 7, 8 | Supplies the historical database and comparison data |
| 2 | — | 3, 4 | 1, 7, 8 | Defines the status, date and metric contracts |
| 3 | 1, 2 | 4, 5, 9 | 7, 8 | Provides transactional reads, writes and restore |
| 4 | 2, 3 | 5, 6 | 7, 8 | Reports must understand pauses before users can save one |
| 5 | 3, 4 | 9 | 6, 7, 8 | Supplies the day selector and Today actions |
| 6 | 4 | 10 | 5, 8, 9 | Reuses coverage and verifies matching prior periods |
| 7 | — | 10 | 1–5, 8, 9 | Independent session rules share the overview file with phase 6 |
| 8 | — | 10 | 1–7, 9 | Uses the existing draft and correction APIs |
| 9 | 3, 5 | 10 | 6–8 | Uses the saved schedule and one-day flow |
| 10 | 1, 6–9 | Release | — | Checks the integrated product and real upgrade path |
