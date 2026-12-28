# Plan: Fit PWA redesign

## Overview

**Goal:** Make daily weight, training and food entry fast on a phone. Keep the
weight trend easy to read, give a workout a clear beginning and end, and keep
every existing record accessible through the redesign.

**How it will work:** Today opens with weight. Train holds sessions and the
exercise library. Log opens the same entry flows as the direct shortcuts.
Progress explains changes over time. Settings stays in the header. Food appears
once a whole meal can be logged and edited. The app works offline in English
with compact controls, accessible charts and light and dark themes.

Before upgrading, the owner saves a backup. Fit upgrades the existing
local database in place. Each release must prove that records survive the update and
that older backups still restore. One active workout survives navigation,
reload and backup. A second window must reload a stale draft before editing it.
Finishing once adds only confirmed work to history.

**Phases:**

1. Baseline and recovery — verify the old app, records and backup before changing them.
2. Design system — establish shared themes, controls and mobile layout rules.
3. Weight and Progress — deliver compact logging, trends and calendar history.
4. Today and navigation — launch the weight-first home screen and shared Log action.
5. Training history and activity — separate sessions, speed up activity entry and search.
6. Exercise progress — show the right metric for each exercise and preserve load filters.
7. Active workout — resume a saved draft and finish it exactly once.
8. Food library — create products, recipes and reusable meals locally.
9. Food journal — log portions, preserve history and show daily protein and energy.
10. Period comparisons — add nutrition trends and a combined weekly overview.
11. Boxing timer — run configurable rounds and optionally log the activity.

## Execution details

### How to use this plan

Read the shared rules first, then execute phases 1–11 in order. The screen,
data and example checks inside each phase are required alongside its Done
condition. Verify features when their owning phase lands. Keep later controls hidden. Commit
subjects are suggestions only. Follow repository instructions for authorization.

The source is *Fit PWA Redesign & Implementation Brief*, 27 December 2026
(`Fit-PWA-Redesign-Implementation-Brief.pdf`). Page references below identify
the design concepts. All functional checks are included here so the work can
proceed without a local PDF. Written behavior takes priority over illustrations.
Treat routes, storage fields and tie-breaks as implementation defaults. Surface
incompatible migrations, feature removals or changes to agreed behavior for
owner decision before proceeding.

### Brief coverage and release checks

| Brief pages | Plan phases | Evidence required |
|---|---|---|
| 1–3, 17 | 1 and every storage change | Baseline, parity, fixture checks, upgrade and recovery results |
| 4, 6, 20 | 3–5, 7, 9 | Today in both release states, direct vs Log flows, old links and Back |
| 5, 16, 19 | 2 and every UI phase | Theme, compact controls, accessible layout and device review |
| 6–7, 20 | 3–4 | Dated weight series, editing, calendar and conflict tests |
| 8–10 | 5, 7 | History, library, activity and mixed workout through reload and finish |
| 11–12 | 6, 10 | Metric-specific results, filters, drill-down and aggregation tests |
| 13–14, 17 | 8–9 | Calculated and manual recipes, group rollback, snapshot round trip |
| 15, 19 | 9–10 | Goal states, macro math, aligned comparisons and coverage |
| 16, 18–19 | 11 | Timer layout, timing, interruption and optional save checks |
| 18–19 | All | Review each phase before the next and rerun combined flows at release |

### Shared acceptance rules

- Keep tests beside the current equivalents in `src/test` and browser flows
  in `e2e`. Use fixed local dates and isolated data. Exercise repository
  failures, UI retry and successful persistence separately. Prevent repeated
  Save/Finish taps while pending. Reuse a stable operation ID on ambiguous
  retries for inserts, including grouped meals. A deliberate second entry
  receives a new ID. Keep entered values visible after failure.
- For ordinary sheets compare against initial or deliberately loaded values.
  Close clean forms immediately. Confirm discard only for meaningful unsaved
  changes, including browser Back. Preserve input on cancellation. Restore
  caller focus after closing. Keep update prompts from interrupting entry.
- Review each changed screen and sheet at 320, 375, 390, 430 CSS px and
  desktop in light and dark. Compare empty and populated screenshots with
  the stated hierarchy and available concept pages. Include long names,
  large text, landscape, keyboard-open forms, errors and selected charts.
  Reject clipping, horizontal page overflow, covered actions, overlapping
  labels, focus loss and color-only distinctions. Check keyboard navigation,
  screen-reader names and values, pinch zoom and reduced motion.
- Verify every visible action with real local data. Run each phase's checks
  and record commands, results, visual findings and outstanding device tests
  in the handoff. Distinguish simulated checks from installed iPhone results.
  Do not claim a release gate passed with outstanding required checks.
- Align the roadmap, architecture, design and testing guidance as the
  corresponding changes land. Reconcile the older one-theme, monochrome
  and two-section instructions through their maintained sources with the
  owner. Do not edit generated instructions or silently ignore a conflict.
  Retain English, offline operation and existing component conventions.

### Context

The December 27 Fit brief gives written behavior priority over mock values.
Phase 1 here covers its baseline, 2–7 cover its core redesign, 8–9 nutrition,
10 analysis and 11 the timer. This plan assumes manual backup and one
recoverable draft with conflict detection. The brief supersedes the older
visual and navigation choices in [the roadmap](../roadmap.md). Preserve its
existing capabilities, including edit, delete, undo, repeat, move, archive,
goal weight, calendar browsing and advanced load comparisons.

- [AppShell](../../src/components/app/app.tsx) routes through wouter.
  [Navigation](../../src/lib/navigation/navigation.ts) remembers two sections,
  validates return URLs and restores focus and scroll. The PWA currently
  launches at `/#/weight`. [Vite](../../vite.config.ts) precaches local assets
  and prompts before activating updates.
- [FitDatabase](../../src/lib/db/db.ts) opens `fit` at Dexie version 3.
  `weightEntries` has unique dates. `sets` reference `exercises` and dated
  `trainings`. `settings` contains goals and export metadata. Internal
  `meta.dataGeneration` guards undo after restore or wipe.
- [exportData](../../src/lib/backup/backup.ts) snapshots five tables in one
  transaction. [parseBackup](../../src/lib/backup/parse-backup.ts) accepts
  versions 1–4, checks exact fields and references, and groups older sets.
  `restoreBackup` replaces everything in a transaction. [DatabaseGate](../../src/components/database-gate/database-gate.tsx)
  handles blocked upgrades, storage failures and generation changes.
- [Testing](../testing.md) covers fake IndexedDB, jsdom and mobile Chromium.
  Recheck the baseline on the current revision before relying on prior results.

### Non-goals

Keep the single-owner offline PWA. Exclude compulsory onboarding, ads,
gamification, AI recommendations, cloud sync, accounts, external
catalogues, dietary prescriptions, social features, barcode/photo recognition,
exercise demos, workout templates and speculative distance or 1RM metrics.
The later ideas in the brief require separate approval.

### Decisions & rationale

**Keep the stack and split by responsibility.** React, strict TypeScript,
Vite, Tailwind v4, Dexie, wouter and SVG already cover the work. Switching
frameworks would require retesting storage, navigation and installation without
solving the current workflow problems. Retain Embla for period browsing.

- Keep route composition and shared sheet ownership in `src/components/app`.
  Put sheets inside the data generation boundary so a restore closes stale forms.
  Screens compose small panels and own local interaction state. Keep route
  parameters for shareable ranges, filters and return paths.
- Use feature-specific read hooks over repository queries with `useLiveQuery`.
  Move new workflow rules into `src/lib/weight`, `src/lib/training` and
  `src/lib/nutrition` as needed. Keep pure calculations in `src/lib/stats`
  and calendar math in `src/lib/dates`. Reuse the same result for a summary,
  chart and accessible readout. Query by date or exercise where practical.
  Profile large histories before adding caches.
- Keep transactions and invariants in `src/lib/db`. Split backup readers by
  feature as each new format arrives. Keep one version dispatcher and one
  all-table restore. Extract from existing screens when moving each flow.
  A global state store or wholesale folder move would add coordination work.

**Design system approach.** Use the brief's Performance Journal direction.
Start with shared roles, exercise them on the weight flow and carry those
patterns into the remaining screens. Maintain [the style guide](../design-style-guide.md)
as components ship. Follow [component conventions](../../STYLE_GUIDE.md).

| Layer | Implementation and acceptance |
|---|---|
| Foundations | Define semantic CSS variables in `src/index.css`, expose them through Tailwind and map existing roles during transition. Light ground, surface, primary, accent and text use `#F2F4F3`, `#FFFFFF`, `#153B43`, `#127367`, `#18242C`. Dark starts with `#151B20`, `#21292E`, `#EDF2F2` and `#7ED6C4` accent. Define muted text, rules, focus, destructive, disabled, chart and overlay pairs in both themes. Use system appearance by default and allow Light/Dark in Settings. |
| Hierarchy | Use system sans and tabular digits, 28–36 px metrics, 24–30 px titles, 14–17 px labels, 14–16 px body and readable 12 px metadata in scalable units. Group related content on bordered white or dark surfaces with 12–18 px corners, 8/12/16 spacing and plain rows. Reserve the strongest contrast for the primary number or action. |
| Controls | Extend `src/components/ui` buttons, fields, native sheets, segmented controls and toasts. Add a reusable compact stepper with direct decimal entry, unit, field error and accessible increment names. Use compact pickers for choices. Each domain supplies precision, bounds and steps. Keep blank input distinct from zero and accept comma decimals. Search, names and notes can span the row. |
| Layout and interaction | Use component-local `*.styles.ts` with clsx, shared safe-area offsets for navigation, sheets, toasts and focused fields. Allow 44 px hit areas, keyboard use, visible focus, screen-reader labels, reduced motion and text enlargement. Keep one primary action per surface. Test empty, loading, saving, error, disabled, selected and populated states. |
| Charts | Share axes, range controls, selection and text alternatives under `src/components/charts`. Use neutral signed weight changes, teal emphasis, blue carbs and amber fat with labels. Reserve red for errors and destruction. Preserve tap, keyboard and list access. Keep chart inspection separate from period swipes. |

**Storage checkpoints.** Keep JSON v4 and Dexie v3 unchanged through phase 4.
Use the next JSON version in phase 5 for settings and training extensions,
then another in each of phases 7, 8 and 11. Introduce draft and order fields
together, include the complete food model and goal before phase 9, and add
timer presets last. Bump Dexie when stores, indexes or migrations change.
If earlier builds can discard new fields on write, use a database version
boundary and block stale writers before accepting the new shape. Verify with
an old window left open during upgrade.

**Data preservation and release procedure.** Apply these checks to every
release that changes storage or record semantics.

1. The owner exports the installed app's JSON before the first upgrade and
   keeps it outside browser storage. Check that the file opens and contains
   the expected tables and counts. Keep it until the upgraded app has been
   checked and a fresh export verified. Skip the intermediate reminder release
   and forced export. Test only with synthetic data in disposable profiles.
2. Keep the same production origin, PWA identity, scope, database name, keys
   and existing version chain. Upgrade in place. Prefer additive stores and
   optional fields with read defaults. Avoid rewriting old rows for display
   changes. For a required conversion, check references and values inside
   the upgrade transaction and throw on mismatch. Never reset storage on error.
3. Version IndexedDB and JSON independently. Add a new writer and strict reader
   before the first write of each new shape. Keep v1–4 and all intervening
   readers. Validate under the source version before conversion. Include all
   user stores in export, preview, restore and wipe together. Keep `meta`
   local. Show a replacement warning, counts including drafts, and an export
   option. An older file lacks newer collections, so explicitly show what
   replacement would remove. Only confirmed restore or wipe clears data.
4. Test both direct upgrades from every supported database and skipped releases.
   Compare sorted records field by field against the pre-upgrade snapshot,
   including IDs, links, timestamps, dates, numeric precision, notes, goals,
   archive state, metric locks and preferences. Compare missing optional fields
   with documented defaults. Preserve legacy orphan rows during database
   upgrades. Keep invalid backup references rejected and surface any existing
   export that fails validation before release. Verify export → clean profile
   → restore → export, allowing only known metadata differences.
5. Inject upgrade and mid-restore failures, quota errors and blocked connections.
   Reopen and verify the original records and retry. Exercise two windows,
   stale undo and stale autosaves after restore/wipe. Verify old and new builds
   on the same origin with Later, Reload, offline relaunch and an open form.
   Stop release on any unexplained difference.
6. Revert UI through a compatible build retaining the highest shipped schema,
   readers, writer and access to new records. Test that build on an upgraded
   copy. Keep the current database in place. For recovery, export accessible
   current data first, verify the backup in isolation and require explicit
   owner confirmation before replacement. An old backup omits subsequent edits.

### Assumptions

- Use the system font option from the brief to keep typography available
  offline. Keep the English UI and existing units. Theme overrides are local
  settings included in backup.
- Use one `session` entry per recorded attendance, with optional duration on
  that entry. Count distinct nonempty training IDs for overall sessions and
  distinct dates for active days. Keep legacy entries individually editable.
- Each phase is a review boundary. Core is ready for release only after
  phase 7 passes acceptance. Keep existing flows usable throughout.

### Phases

Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` for every
phase. Run `pnpm test:browser` for navigation, gesture and layout changes.
Use Node 22.12+ with the pinned pnpm 10.24.0, installed dependencies and
Playwright Chromium. If pinned pnpm is unavailable, diagnostic fallbacks are `node_modules/.bin/eslint .`,
`node_modules/.bin/tsc -b`, `node_modules/.bin/vitest run` and
`node_modules/.bin/vite build`. Playwright's server invokes pnpm, so browser
tests are a post-setup gate. Check real installed builds on iPhone before
release, including offline updates, safe areas, keyboard, larger text and
landscape. Keep [testing guidance](../testing.md) current with each new flow.

#### Phase 1 — Baseline and recovery

- **Goal:** Establish evidence of what must survive.
- **Changes:** Extend `src/test/backup.test.ts`, `training-migration.test.ts`
  and `db-test-utils.ts` with a reusable v3 database and v4 JSON comparison.
  Include two trainings on one date, archived exercises, all metrics, notes
  and locked exercises without sets. Capture empty and populated flows in a
  disposable profile. Use the brief's synthetic file if available. Otherwise
  generate equivalent test data, mark it synthetic and assert its own values.

**Baseline checks**

- Record the source revision, tool versions and actual command results. Inspect
  the installed app's routes, schema chain, validator, update prompt and undo
  behavior in a disposable copy. Use the same origin for both builds in QA,
  isolated from the owner's profile. Capture weight calendar paging, an
  exercise at a chosen load, training detail, repeat/move and Settings.
- The original sample spans September 1 through December 27, 2026. Freeze the
  local test date at December 27 for relative windows. If unavailable, include
  explicit boundary, tie, sparse and same-day cases in the replacement.
  Keep a separate empty profile. Never ship a demo importer.
- For pre-training schemas compare original set fields plus one generated
  parent per date and valid links. Generated parent IDs can vary across
  independent migrations. Existing IDs must match exactly.
- Test an orphan separately. Preserve it in place, identify the affected
  records, allow a clearly labelled raw recovery export and keep the normal
  restore validator strict. If a valid round trip is impossible, stop release
  for a repair decision. Never silently omit a row or invent its parent.

- **Verification:** Run the old build, export and restore in a fresh profile,
  compare records and verify a deliberately changed field fails comparison.
  With the original fixture expect 91 weights, 26 exercises, 65 trainings,
  775 entries, latest 85.4 kg and bench best/latest 74/70 kg.
- **Done when:** The existing data and navigation have repeatable regression
  checks, including old backup imports and failed replacement.
- **Suggested subject:** `test: capture Fit data and workflow baselines`

#### Phase 2 — Design system

- **Goal:** Make the new visual rules reusable across existing screens.
- **Changes:** Apply the design system above in `src/index.css`, `ui`, chart
  styles, `index.html` and manifest colors. Use the system theme first.
  Migrate the goal editor as the first compact control. Update the design guide.

**Control and layout checks**

- Use a centered, fluid reading column on wide screens. On phones, stack
  header, grouped content and bottom navigation. Keep the final row and
  primary action reachable above navigation, keyboard and safe areas.
  Pair navigation icons with text. Give icon-only controls accessible names.
- Put context on the left and a compact right-aligned value with its unit
  on the right. Use inline −/+ for repeated changes, tap for exact numeric
  input and compact pickers for dates, meal, group and preset choices.
  Use decimal or integer input modes as appropriate. Wrap onto another row
  at large text sizes. Keep names, search and notes free to use full width.
- Apply these rules to all numeric forms as their phases land, including
  historical edits and Settings. Preserve positive body kg to tenths,
  load kg to hundredths and positive whole reps/seconds. Test stepping,
  direct entry and round-trip of 72.55 kg load without rounding to 72.5.
- Follow system appearance until phase 5 persists the override. Verify
  both themes by changing the OS preference. Check contrast of labels,
  focus, chart marks and disabled/error states on their actual backgrounds.

- **Verification:** Check 320, 375 and 430 px, desktop, both themes, large text,
  focus return, comma input, invalid numbers, safe areas and reduced motion.
- **Done when:** Shared controls work offline in both themes and existing
  screens remain readable during conversion.
- **Suggested subject:** `feat: introduce Fit themes and compact journal controls`

#### Phase 3 — Weight and Progress

- **Goal:** Deliver the first complete logging and analysis flow.
- **Changes:** Extract a shared sheet from `weight-screen` and
  `weight-entry-form`. Prefill latest or blank, date today, load the occupied
  date's note and value, require explicit replacement for a collision and
  recheck the expected occupant in `weight.repo.ts`. Preserve delete/undo.
  Extend `weight.stats.ts` with inclusive local 7/30/90 days and All.
  Compute seven-calendar-day means on measurement dates with six prior days
  available before clipping. Use raw first-to-last change, count, mean and
  independent latest date. Keep the goal and paged month/week history.
  Extend `line-chart.tsx` with restrained dots and touch inspection outside
  the calendar pager. Bound rendered rows and reduce dense markers only.

**Screen and editor**

- Place latest kg and its actual date above the trend, with Log weight and
  neutral signed change for the visible dates. Default to 1M ending today.
  Label 1W, 1M, 3M and All with actual bounds. Use local date arithmetic
  across leap days and daylight changes. Keep aggregation independent of range.
- Show a labelled rolling line and measurement dots, a labelled user goal
  when set, then period average, count and newest-first editable rows with
  date, kg and note. Tap, drag or use arrows to read date, raw kg and trend
  without changing latest. Thinning dots must preserve every selectable
  measurement. Keep Month, Weeks, week drill-down and All history reachable
  with existing arrows, swipes and weekly averages with measurement counts.
- With no records show “Log your first weight” and no inferred value or goal.
  With one observation show a point and “—” for change. An empty range keeps
  global latest dated separately. Saving closes once and updates all views.
- Opening Log on an occupied date enters explicit edit mode. Changing dates
  must not silently overwrite typed values. Moving an existing entry keeps
  its ID and content, identifies any destination record to be removed and
  requires confirmation. Within the transaction compare source and destination
  against the loaded snapshots, including absence, same-ID changes and data
  generation. On conflict keep input and offer reload. Cancel leaves both intact.

**Acceptance example**

For a 1W ending March 10, store March 3, 4 and 10 at 80, 82 and 86 kg.
March 4's trend is 81, March 10's is 84. The visible mean is 84, count 2,
change +4 kg. Add March 11 at 85 kg and keep March 10 selected as end.
Latest becomes 85 kg on March 11. The other results stay unchanged.

- **Verification:** Extend weight, stats, charts and pager tests for sparse,
  flat, single, empty, long and backdated data, range boundaries, a competing
  write, moving onto an occupied date, drag versus swipe and note preservation.
- **Done when:** A save refreshes the chart once, fewer than two observations
  show no change, and every original record is reachable and editable.
- **Suggested subject:** `feat: add weight trends and compact weigh-in editing`

#### Phase 4 — Today and navigation

- **Goal:** Connect the first daily workflow to the new shell.
- **Changes:** Update `app`, `mode-nav`, `src/lib/navigation` and
  `vite.config.ts`. Launch Today, preserve old weight, exercise, training
  and settings links including queries. Map old section URLs to the new tabs.
  Share weight and week summaries with Progress and Train. Log opens working
  actions only. Keep existing set entry accessible until workout ships.
  Keep the header Settings link and update prompt reachable.

**Navigation contract**

Use the existing hash router. The following paths are implementation defaults.
Preserve existing fragments and validated query state even if aliases are used.

| Hash | Destination and behavior |
|---|---|
| `#/`, `#/today` | Today. Use `/#/today` for new launches and Today for unknown routes. |
| `#/weight` | Progress → Weight. Preserve legacy `view`, `month`, `week`, `end` history links. Use a separate range parameter for trends. |
| `#/exercises` | Train → History or Exercises. Preserve `view=library`, `week` and `archived`. |
| `#/trainings/:id` | Saved training detail, never a draft. |
| `#/progress/exercises`, `#/exercises/:id` | Searchable Progress list and exercise detail from phase 6. Keep existing detail available throughout. |
| `#/settings` | Header gear, goal weight, existing units where supported, storage, backup and restore. Add appearance in phase 5 and protein goal in phase 9. |
| `#/workout`, `#/food` | Train draft in phase 7 and daily journal in phase 9. Opening a URL alone creates no records. |
| `#/progress/nutrition`, `#/progress/weekly`, `#/train/timer` | Phase 10 Nutrition tab and labelled Weekly overview detail, then phase 11 timer under Train. |

- A previous manifest and a bookmark can both send `/#/weight`. Honor the
  weight link in both cases. Verify Today is one tap away, check updated
  manifest launch separately and retain the same installation identity.
- Core bottom order is Today, Train, prominent Log, Progress. Insert Food
  between Log and Progress only in phase 9. Log opens a choice without
  changing the selected tab. No standalone Weight, Settings or Timer tab.
  Progress starts on Weight. Train starts on History. Remember each overview
  and restore its range, filters, scroll and focused row after detail loads.
  Extend the return-path allowlist, reject external targets and clear stale
  navigation state on replacement. Missing IDs offer a safe way back.
- Log choices are Weight, Workout (Start/Resume), Activity and later Food.
  Reveal Activity in phase 5 and Workout in phase 7. Direct shortcuts bypass
  the chooser. Never auto-open a last-used exercise. Back from a chosen
  form returns to its caller, with no orphaned chooser or duplicate history.
  Test Close, Escape, browser Back and focus return from both entry paths.

**Today, top to bottom**

1. Local date, Today heading and header Settings. Lead with latest dated kg,
   direct Log weight, signed 30-day change, compact 30-day trend and View
   trend opening Progress Weight with the same period. Reuse phase 3 states.
2. From phase 9, show recorded kcal, protein first with optional goal,
   carbs and fat in grams, and direct Log food. Empty days offer Add food.
3. Display the current Monday–Sunday range, seven labelled day counts,
   sessions and active dates, a link to that week and Start/Resume workout
   when available. With no sessions show the empty week and working actions.

Verify each section independently with missing data in the others. Refresh
today's date, summaries and default entry dates on local midnight or foreground
without moving an explicitly selected historical date.

- **Verification:** Extend app and navigation tests for launch, direct links,
  modal Back, filter/scroll/focus return and generation resets. Check installed
  launch from the previous manifest and a new install. Test bottom spacing.
- **Done when:** Today → Log weight → Progress → Back works offline and old
  bookmarks still reach their intended records.
- **Suggested subject:** `feat: open Fit on Today with shared logging and bottom navigation`

#### Phase 5 — Training history and activity

- **Goal:** Make history concise and activity logging explicit.
- **Changes:** Extend the v4 backup format with a new version for optional
  exercise group, pin and session duration. Update `db.types.ts`,
  `set-values.ts`, repository writes, undo and parsers together. Keep old
  session values valid. Include optional training duration. Add the theme
  preference to settings and this format.
  Split `exercises-screen` into history and a reusable searchable picker with
  recents, pins, group filters and unclassified entries. Require explicit
  `TTrainingTarget` on new, repeat and historical paths in `training-links.ts`,
  `sets.repo.ts` and callers. Remove the single-training auto-attach fallback
  in `trainings.repo.ts` for these paths. Default quick activity to a new training. Support custom
  activities, previous selection, optional time and notes. Preserve move,
  repeat, archive, undo and historical editing in training detail.

**History and library**

- Train → History shows the selected Monday–Sunday week and dated daily
  counts, a prominent workout action once available, quick Log activity and
  compact newest-first rows. Show date, title, distinct exercise/activity
  count and entry count. Use existing title fallback. Two trainings on Monday
  and one on Thursday count as three sessions across two active days.
  Exclude empty parents and drafts from totals. Keep named empty parents
  accessible for editing. Check Today, Train and later Weekly overview agree.
- A row opens saved detail showing name, date, optional duration and notes,
  exercises and individual values with notes. Keep editing, adding, moving,
  deleting, undo, repeat last set and repeat day distinct from starting a
  workout. Keep the existing alphabetical exercise and creation-time/ID
  order for legacy data. Phase 7 adds explicit order for new workouts.
- Train → Exercises has search, wrapping group filters or a compact picker,
  recent/pinned rows, New exercise, full list and archived section. Show
  name, group, metric and applicable record summary. Trim, collapse spaces
  and case-fold for matching while preserving display names. Offer All,
  Chest, Back, Legs, Shoulders, Arms, Core, Activity/Cardio and Unclassified.
  Group is optional. Reuse this picker in workout and Progress with suitable
  filters. An empty result offers filter reset or creation. Archive removes a
  choice from new logging while keeping its history and restore action.
- Persist system/light/dark in Settings. Verify a missing preference follows
  system, an override survives reload and backup, and System follows changes.

**Quick activity**

- Open from Train or Log. Choose a session exercise or create one inline
  (e.g. Boxing, Running, Swimming or Mobility). Default to local today and
  the previous eligible activity when available. With it selected, one Save
  completes a new training. Allow explicit date and existing session choice.
  Show optional duration and note, no strength fields. Return to the caller.
- Use optional positive integer `durationSeconds` for session entries,
  separate from timed holds' `seconds`. Convert minutes at the input boundary.
  Missing means unrecorded. Keep reps, load and hold seconds null for session.
  Show known activity times in detail, label partial totals and allow an
  optional separately recorded training duration without double counting it.
  Include both fields in validation, editing, repeat, undo comparisons and
  backup. Protect a parent with duration from empty-parent cleanup.
- Test one pre-existing Monday workout plus a double tap on Save Boxing.
  Expect exactly one additional training. Verify explicit attachment to
  the original instead, stale/mismatched targets, a duration-only edit
  blocking stale undo, and a legacy session with no time.

- **Verification:** Run the data procedure, training, settings and exercise
  tests. Check two same-day workouts, independent Boxing, mixed metrics,
  absent duration, archived history, empty groups and search over 26+ names.
- **Done when:** Today and Train agree on session and active-day counts.
  An unrelated session never receives an entry by date alone.
- **Suggested subject:** `feat: add explicit activity logging and searchable training history`

#### Phase 6 — Exercise progress

- **Goal:** Make the default chart meaningful across loads.
- **Changes:** Extract history and filters from `exercise-detail-screen`.
  Extend `exercise.stats.ts` for daily max kg, best reps, longest hold and
  weekly or monthly activity frequency. Reuse ranges and picker. Combine
  same-day results for daily metrics and retain session links. Keep exact-load
  total/best with saved preferences under advanced filters.

**Progress → Exercises**

Search tracked exercises by name and group. Show metric, training-day count
and a relevant record or frequency. Open detail with name, group, labelled
latest and personal best where meaningful, metric and period selectors,
chart, then dated history. A selected day or bucket lists every linked session.
Return with the prior search, selection and scroll intact.

| Type | Default series in phase 6 | Detail and secondary results |
|---|---|---|
| Weighted reps | Highest kg across all sets each day | Best set with kg, reps and date. Phase 10 adds volume in kg × reps. |
| Reps | Highest single set each day | Daily or session totals for repetitions and sets |
| Time | Longest hold each day in seconds | Total hold time and count, readable mm:ss |
| Session, including running | Attendance entries per calendar week or month | Distinct active dates, known duration and coverage. Show “Not recorded” when all durations are missing. |

- Reuse the phase 3 range controls. Clip buckets to the selected interval,
  label partial periods and leave missing results empty. Personal best uses
  all eligible history. Latest uses the most recent recorded day's result,
  with date, even outside the range. For equal top loads prefer more reps,
  then most recent date and a stable ID tie-break. Label activity frequency
  by period instead of inventing a strength record.
- Under Advanced, use a compact load picker and Day total/Best set for
  reps at that load. Preserve existing alternatives for other metrics.
  Show the active scope. Saved filter preferences never replace the default
  all-load series or redefine the global record.
- Test 70 × 10 and 74 × 5 in separate sessions on one date followed by
  70 × 8 the next day. Expect daily kg [74, 70], best 74 × 5, latest 70,
  two links on day one and 10 then 8 reps at 70. Narrow to day two and
  retain the all-time record. Clear filters and recover the original series.
  Test two attendance rows in one training as two exercise attendances,
  one overall training and one active date.

- **Verification:** Extend `stats.test.ts` and `exercises.test.tsx` for 74 kg
  best versus 70 kg latest, same-day sessions, empty ranges and missing time.
- **Done when:** History, labels and chart agree for every metric and a tap
  opens the underlying sessions.
- **Suggested subject:** `feat: show exercise progress by metric across training days`

#### Phase 7 — Active workout

- **Goal:** Complete a workout across navigation, reload and interrupted saves.
- **Changes:** Add a singleton draft store in the next Dexie version, a
  versioned backup reader/writer and a training repository for start, resume,
  save, discard and finish. Keep stable draft and row IDs, ordering, date,
  name, notes, editable values and completion flags. Serialize local autosaves.
  Check ID, revision and data generation inside each write. Reject stale
  edits and offer reload. Report pending or failed saves and protect unsaved
  edits on close or update. Keep referenced exercises available for recovery.
  Add Start/Resume to Today, Train and Log. Show previous comparable sets,
  copy values into incomplete rows, allow corrections and removal.
  Flush edits, review incomplete rows and require confirmed work. In one
  transaction validate exercises, lock metrics, insert training and confirmed
  entries, then remove the matching draft. Use a stable finish ID for retries.
  Open the saved summary with edit access.

**Workout interaction and persistence**

- Start opens a dated workout with optional name and note. If a draft
  exists, show Resume with its date and name. Add exercise from search,
  recent or pinned choices without leaving the workout. Stack exercise
  blocks with numbered rows, previous result, editable values, Done state,
  optional row note, removal and Add set. Keep Finish reachable while
  scrolling. At narrow widths wrap notes and previous results below fields.
- Weighted rows take kg and reps, bodyweight only reps, holds minutes/seconds
  stored as seconds. Activity uses attendance plus optional duration.
  Show the most recent saved matching exercise and metric on or before the
  draft date, excluding the draft. Prefer corresponding set number, then
  the last set. When adding a row copy the preceding row's useful values
  or the comparable result. Leave new rows unchecked and notes blank.
  Never infer completion from a copied value. Validate on Done, allow
  corrections and require reconfirmation after changing completed values.
- Preserve partially typed values separately from valid final numbers.
  Store the expected exercise metric. If an exercise is archived or its
  unlocked metric changes elsewhere, preserve the draft and offer recovery
  or explicit removal before finish. Never reinterpret its cells silently.
- Persist ordered blocks and rows through finish, editing, backup and
  restore. Add optional block and row positions to completed sets and
  update `training.stats.ts` grouping so repeated blocks remain distinct.
  Append historical additions and moved rows predictably. Use the legacy
  order only where positions are absent. Test equal creation timestamps,
  nonalphabetical blocks and repeated exercises.
- Back leaves the saved workout resumable. Confirm discard of meaningful
  work. Finish shows counts of confirmed and incomplete rows, offers return
  or explicit omission of incomplete work and blocks zero confirmed rows.
  Use the draft's stable finish ID as the training ID. A retry resolves to
  the existing result without recreating rows. Open read-only history with
  Edit, clear Resume, and keep the draft intact on transaction failure.
- Run a mixed workout with all four metrics. Change a copied value, leave
  one row incomplete, navigate away, reload offline and finish twice from
  competing windows. Verify exact values, order, notes, locks, one training,
  no incomplete entries and no remaining draft after restore of the result.

- **Verification:** Run the data procedure with a partial draft. Test two
  windows, repeated Start/Finish, navigation, offline reload, failed writes,
  discard, archived exercises, restore during autosave and an interrupted
  finish. Check all core flows on an installed phone.
- **Done when:** One draft round-trips through backup, a stale window cannot
  overwrite it and each finished workout appears once. Release core only
  after phases 1–7 pass together.
- **Suggested subject:** `feat: persist and resume one active workout safely`

#### Phase 8 — Food library

- **Goal:** Prepare tested local storage and calculations before exposing Food.
- **Changes:** Add product, recipe, saved meal, log snapshot and optional
  protein goal support in Dexie and backup together. Implement pure nutrition
  calculations, search and archive. Use per-100 g nutrients, measured positive
  cooked yield, manual recipes and explicit gram conversions. Scale by grams
  divided by 100. Keep zero valid and missing values distinct. Save names,
  portions and nutrients with each log. Write grouped meals atomically.

**Calculation and storage contract**

- Product stores owner-supplied name, label kcal and protein, carbs and fat
  in grams per 100 g, plus optional brand, unit and usual portion. Accept
  finite nonnegative nutrients, including explicit zero. Mark unknown fields
  separately. Require finite positive gram quantities and an explicit grams
  conversion for each non-gram unit. Never assume a serving size.
- Calculated recipes reference products and ingredient grams. For each
  nutrient sum `per100 × ingredientGrams / 100`, then compute
  `batchTotal × 100 / measuredCookedYieldGrams`. Reject absent or nonpositive
  yield. Display the calculated values before saving. Manual recipes take
  per-100 g values directly without requiring ingredients or yield.
- A saved meal groups products/recipes with usual portions. Retain individual
  items for adjustment. Scale each nutrient by `portionGrams / 100`.
  Carry full calculation precision through aggregation and round for display.
  Unknown inputs produce an unknown result for that nutrient or a clearly
  labelled partial sum with coverage. Do not silently substitute zero.
- Store log ID, local date, section, group link where applicable, definition
  reference, name, actual grams and per-100 g snapshot including label kcal.
  Recalculate portion edits from that snapshot. Choosing a replacement item
  explicitly takes a new snapshot. Library changes affect future selections
  only. Archive preserves referenced definitions and historical snapshots.
- Test a 200 g ingredient at 150 kcal and 12 g protein per 100 g with a
  cooked yield of 150 g. Expect 200 kcal and 16 g protein per 100 g, then
  150 kcal and 12 g for 75 g. Change the product and edit the old portion
  to 50 g. Expect 100 kcal and 8 g even after export and restore.

- **Verification:** Test invalid references, zero yield, fractional grams,
  whole-meal rollback, edited ingredients and immutable history. Run the data
  procedure including backups without food.
- **Done when:** Repositories can round-trip complete food histories alongside
  legacy records. Navigation still exposes only working flows.
- **Suggested subject:** `feat: store personal foods and historical nutrient snapshots`

#### Phase 9 — Food journal

- **Goal:** Make repeat meals quick to log and correct.
- **Changes:** Build library editors, daily meal sections, recent search,
  portion preview, duplicate, edit and delete. Support custom sections,
  saved meal adjustments and a manual optional protein goal. Show recorded
  kcal, grams and daily distribution. Connect Today, Train, Log, Food,
  Progress in that order. Add Food to Today and Log together.

**Journal and entry**

- Food opens on local today with date navigation. Show recorded label kcal,
  protein first, carbs and fat in grams, daily macro distribution using the
  phase 10 formula, then Breakfast, Lunch, Dinner, Snack and custom sections.
  List item, grams and kcal per row. Provide Add food and Browse library.
  Empty dates offer logging and remain unrecorded.
- Today and Log default to today. Journal shortcuts retain selected date
  and section. Show date and section before Save. Search Recent, Products,
  Recipes and Saved meals. Favorites are optional. Offer creation, editing and archive from the
  library. Make recent/usual portions selectable, allow steppers and direct
  grams, recalculate the preview live and save without ingredient re-entry.
- Duplicate a prior item or meal into a chosen date and section using its
  snapshots. Allow individual portion adjustments before saving the group.
  Edit, move or delete a single logged row without affecting siblings.
  Verify cancelling or failing a group save creates no partial meal and
  retrying a successful submission creates no duplicate.
- In Settings allow a positive manual grams/day goal or unset. Show logged
  protein alone when unset. With complete logged values show logged vs goal
  and `max(0, goal − logged)` remaining. At 112/150 expect 38 g remaining,
  at 160/150 expect 0 with no error. Missing or partial data must be labelled.
  Apply the current goal as a labelled comparison reference across periods.

- **Verification:** Create both recipe modes, log a changed portion and a
  saved meal, edit the definition, then edit one log. Check other dates,
  missing days, goal unset/exceeded, offline use and restored totals.
- **Done when:** Repeated items require only selection and portion. Historical
  totals survive library edits and backup.
- **Suggested subject:** `feat: add daily food logging and optional protein tracking`

#### Phase 10 — Period comparisons

- **Goal:** Compare measured weight, training and logged food with coverage.
- **Changes:** Add Progress Nutrition and Weekly overview. Normalize macro
  energy shares using 4/4/9 kcal per gram, retain label kcal separately and
  explain differences. Include protein trends, logged-day averages, target
  coverage and aligned weeks/months. Sum kg × reps for compatible loads only.
  Keep reps, durations, frequency and group breakdowns separate.

**Period rules and examples**

- Implement the daily calculation in phase 9 and reuse it here. For protein
  P, carbohydrate C and fat F in grams, divide each of 4P, 4C and 9F by
  their sum. For periods sum grams before calculating shares. Show labelled
  teal, muted blue and muted amber shares with a text alternative. With 10 g
  protein, 10 g carbs and 5 g fat, expect 32%, 32%, 36%. If the label says
  130 kcal, retain 130 and explain the 125 kcal macro estimate. Hide undefined
  shares for zero energy or incomplete inputs and explain why.
- Progress → Nutrition shows selected dates, label energy, macro shares and
  daily protein grams with an optional goal line and days reaching target.
  Show gaps for missing days. Use only days with recorded, known totals
  for each average and goal denominator. Identify partial days separately.
  Logging coverage does not establish full consumption.
- Weekly overview is a detail link. Align Monday–Sunday weeks and calendar
  months in local time. Compare adjacent periods with actual date bounds,
  flag incomplete periods and suppress deltas with missing operands. Show
  measured mean kg and count, food days, average kcal and protein, training
  sessions and active dates. Use weekly means for weekly weight comparisons.
- Provide exercise and group breakdowns for compatible weighted volume,
  rep totals, hold duration and attendance in separate units. Count training
  frequency by distinct nonempty training IDs. Never add unlike quantities.
  Two sets of 70 × 10 and 74 × 5 give 1,070 kg × reps regardless of any
  bodyweight sets. Two known food days at 100 g and 140 g in a seven-day
  week average 120 g with 2/7 coverage and 1/2 reaching a 130 g goal.
  Test month/year transitions and leap February alongside empty comparisons.

- **Verification:** Test partially logged weeks, no data, zero macro energy,
  missing goals, multiple sessions per day and boundary dates.
- **Done when:** Every summary identifies period, unit and coverage. Missing
  days never lower averages and comparisons make no causal claims.
- **Suggested subject:** `feat: compare weekly weight nutrition and training with coverage`

#### Phase 11 — Boxing timer

- **Goal:** Run accurate rounds from Train with optional activity logging.
- **Changes:** Reuse compact controls for rounds, work and rest. Add presets
  with backup support, preparation, pause/resume/reset, fullscreen, local sound
  cues and optional vibration. Derive state from elapsed time and deadlines.
  Offer one explicit activity save on completion through the existing flow.

**Timer setup and run**

- Enter from Train. Use three parameter tiles (brief pattern C) for Rounds,
  Round and Rest. Show large tabular values, units, −/+ and tap for exact
  entry. Durations use mm:ss. Require positive whole rounds and work seconds,
  allow zero rest. Preview `rounds × work + (rounds − 1) × rest` separately
  from preparation. Support saving and recalling named presets such as Bag,
  Pads and Sparring without changing active timing.
- Show phase, round/total and remaining time in a high-contrast fullscreen
  view. Start with preparation. Cue work start/end and the 10-second warning
  for sufficiently long rounds. Vibration is optional. Visual state must
  remain usable if audio is denied. Pause freezes remaining time, resume
  resets the deadline and reset returns to setup without logging.
- Test a delayed callback spanning multiple transitions. Recover the current
  phase without replaying missed sounds. Verify foreground return, lock,
  offline cues and reset while paused. Completion offers Save activity or
  Skip. Prefill elapsed work plus scheduled rests, excluding pauses and
  preparation, allow correction and reuse the phase 5 duplicate guard.

- **Verification:** Test 6 × 3 minutes plus 5 × 1 minute = 23 minutes before
  preparation, delayed callbacks, 10-second warnings, lock, background,
  interruption, audio denial and repeated saves on an installed PWA.
- **Done when:** No final rest is added, resume shows the correct time and
  device-specific limits are documented before claiming background alerts.
- **Suggested subject:** `feat: add configurable boxing rounds and optional activity logging`

### Execution and release order

| Finish through | Required combined check before release |
|---|---|
| 7 · Core | Upgrade the baseline, verify all old workflows and launch, log weight, find exercise progress, save activity, resume and finish a workout offline. Food and timer are absent. |
| 9 · Nutrition | Repeat core checks. Create, log, correct and restore a meal. Today, Food and Log agree. Progress still has only Weight and Exercises. |
| 10 · Analytics | Recheck previous flows and compare the same periods across all domains with partial coverage. |
| 11 · Timer | Repeat the combined checks and verify timing and optional logging on the installed PWA. |

Phases 1–6 and 8 are intermediate checkpoints. Keep the application usable
at each checkpoint. Build and test before starting the next phase. Serialize
schema changes and test upgrades from every earlier released format, including
skipped releases. Each release also requires the shared acceptance rules and
the applicable data preservation checks above. Deployment is a separate action.
