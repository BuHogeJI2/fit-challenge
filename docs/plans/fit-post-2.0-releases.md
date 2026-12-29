# Plan: Fit after 2.0 — daily logging, corrections and progress

## Overview

Fit can split a workout when a set is logged from Progress. Recording familiar
foods takes extra steps, and fixing a wrong label leaves earlier totals wrong.
Five releases address these problems while keeping the journal usable offline.

A nutrition correction will show its impact before saving. One Undo will
restore the affected values together. Where an old recipe cannot be
reconstructed, Fit will keep its recorded values and explain the omission.
A changed recipe gets a separate identity through Duplicate.

**Phases**

1. **Workout destination** — v2.0.1 keeps added and repeated sets in the intended workout.
2. **Recovery baseline** — v2.1.0 starts with a populated copy of the old data format.
3. **Amounts and nutrition** — calculate grams, milliliters, pieces and cooked dishes consistently.
4. **Food history storage** — retain versions, quantities and corrections through backup and restore.
5. **Correction preview** — show affected dates, dishes, totals and skipped records.
6. **Correction and Undo** — apply or reverse the whole change safely, even after reopening.
7. **Food definitions** — create products and dishes, edit nutrition or duplicate a recipe.
8. **Library** — find favorites and frequently used foods in a searchable grid.
9. **Journal and quick add** — add a usual portion in one tap or adjust it first.
10. **Meal templates** — reuse a whole meal, edit its portions and undo the group.
11. **Local dates** — make dates consistent throughout Fit.
12. **Appearance and Settings** — finish v2.1.0 with readable controls and iPhone checks.
13. **Today** — v2.2.0 keeps weight first and brings protein and a pinned sport forward.
14. **Workout rows** — enter more sets without scrolling past repeated controls.
15. **Training history** — browse recent and older weeks continuously.
16. **Exercise management** — find, group and pin exercises from Train.
17. **Weight and exercise progress** — v2.3.0 makes trends and records easier to inspect.
18. **Nutrition and comparisons** — compare equivalent periods and explore the same dates.
19. **Round timer** — v2.4.0 keeps the running clock readable at a distance.

## Execution details

### Context

Baseline is `v2.0.0` (`bd74a05`). The designer's *Fit Final Implementation
Handoff*, 29 December 2026, has 18 pages. The owner approved the five
releases above and conservative handling of older dishes. Pages 2–12 and 18
define the Food release. Page 14 provides the earlier regression fix.
Pages 13–17 supply the later improvements. Written behavior takes precedence
over sample values. The checks below specify the work even without the PDF.

Read the [project setup](../../README.md), [roadmap](../roadmap.md),
[architecture](../architecture.md), [design guide](../design-style-guide.md),
[testing guide](../testing.md) and [code style](../../STYLE_GUIDE.md).
Keep the safety and offline checks from the [original plan](fit-pwa-redesign.md).
The new correction rule supersedes the earlier snapshot-only rule.

| Area | Starting point and constraint |
|---|---|
| Navigation | `src/components/app/app.tsx`, `journal-shell` and `src/lib/navigation/navigation.ts` use wouter hashes, query state, Back, focus restoration and an unsaved workout guard. Today, Train, Log, Food and Progress remain in place. |
| Training | `SetEntrySheet` offers saved or new trainings. `handleRepeat` in `exercise-detail-screen.tsx` can bypass it. `TTrainingTarget` represents persisted parents. The active draft is separate. `useDraft` queues saves. `finishWorkout` commits completed rows in block order. |
| Food | `src/components/food-journal/food-log.tsx` combines selection, library actions and editing. `recentFoods` limits history to 100 rows. `uniqueRecent` substitutes last grams for usual grams. `startPortion` creates a batch only for multiple rows and records no template ID. |
| Persistence | `FitDatabase` in `src/lib/db/db.ts` opens `fit` at Dexie 7. JSON writer 8 and readers 1–8 live in `src/lib/backup/`. `TFood.revision` guards writes. A `TFoodEntry` has a source ID, grams and nutrient snapshot, without the historical ingredient list, yield or entered unit. |
| Analysis | `src/lib/stats/{trend,records,overview}.ts` feed `Trend`, `ExerciseProgress` and `insights`. Current and previous calendar bounds are computed independently. `src/lib/timer/rounds.ts` already handles elapsed time and presets. |

### Non-goals

Keep React, TypeScript, Vite, Tailwind, Dexie, wouter and the existing PWA
identity. No backend, accounts, remote food catalog, sync, new state library,
unrelated rewrite or automatic release. No inference of historical ingredients,
density or template membership from names or similar totals. No change to
established exercise metrics or automatic merging of past workouts.

### Decisions & rationale

- **Separate the fix from layout work.** A wrong destination changes records.
  Ship that fix first. Keep Food independent of the later Today, history,
  analytics and timer layouts so device testing can isolate regressions.
- **One picker, two targets.** A row opens an editor. Its plus saves the
  displayed serving. Keep management in Library. This avoids an extra form
  for a routine entry and prevents accidental archive actions while logging.
- **Separate identity, version and measured quantity.** A source ID survives
  corrections. A version describes the values and dependencies used. A
  revision protects writes. A measured portion preserves the original
  conversion. A single mutable definition cannot answer all four questions.
- **Corrections are explicit.** Edit nutrition previews all linked versions
  without a scope selector. Duplicate starts an independent identity for
  changed composition. Ordinary entry edits, favorites, renames, archives,
  defaults and piece-size changes cannot recalculate history.
- **Keep evidence.** The owner approved preserving and listing unverifiable
  older recipes. A direct label correction can use an existing source link
  and amount. Replacing missing ingredient history with today's recipe
  would silently fabricate totals. Preserve the prior snapshot for audit.
- **Use an atomic write and a durable correction record.** The existing
  six-second toast alone cannot provide recovery after reload. Store the
  pre-change values, expected resulting state and affected identities
  alongside the write. A later edit must defeat a stale Undo.
- **Use measured data consistently.** Missing values remain unknown. A
  measured zero contributes to coverage. Declared energy and the energy
  implied by macros serve different purposes. Compare like calendar spans
  to avoid exaggerating a partial week's drop in visits.

### Assumptions

- English UI and both shipped themes continue. Follow the existing component
  folders, barrel exports, local `*.types.ts`, `*.styles.ts`, `clsx` and
  semantic tokens. Keep calculations and writes in `src/lib`. Names of new
  helpers and stores below are suggested implementation names.
- With no intervening schema change, the next versions are Dexie 8 and
  JSON 9. Allocate the next free number independently if the baseline moves.
  Keep current product-only calculated ingredients and allow products and
  dishes in templates. No nested templates.
- Use the existing pinned-first recency order for multiple pinned sports.
  Show the chosen name before any one-tap save. Keep week starts on Monday
  and rolling chart windows at 7, 30 and 90 days plus All.

### Phases

#### Checks for every phase

Keep each change independently reviewable. Land tested internal functions
before callers. Leave the working public flow intact until its replacement
covers existing actions. Never ship an empty tab or an inactive button.
Update the affected existing guides alongside behavior and test changes.
The proposed subjects below describe commit boundaries only.

Use Node 22.12+ with the pinned pnpm 10.24.0, installed dependencies and
Playwright Chromium. Run the following from the repository root at every
phase boundary, plus the specific checks listed below.

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm test:browser
pnpm build
```

These scripts exist in `package.json` with `eslint.config.js`, `tsconfig.json`,
`vite.config.ts` and `playwright.config.ts`. On this baseline the underlying
checks passed at release with 481 Vitest tests and 15 mobile Chromium tests.
The pinned pnpm download previously failed in the restricted environment.
Until it is available, local diagnostics are `node_modules/.bin/eslint .`,
`node_modules/.bin/tsc -b`, `node_modules/.bin/vitest run` and
`node_modules/.bin/vite build`. The browser suite launches `pnpm exec vite`
on port 4183 and needs a working launcher and browser. Mark missing checks
as pending. During planning the targeted baseline passed 55 tests with

```sh
node_modules/.bin/vitest run src/test/{workout,food,recovery,period-review,rounds,records,trend,training-entry,dates}.test.*
```

**Component boundaries.** As each flow changes, extract the relevant
view into its own folder under `src/components/`. Keep `food-journal`
responsible for the day, `food-library` for management, `food-picker` for
selection, `food-details` and `food-editor` for definitions, `portion-editor`
for amounts, `meal-template` for groups and `nutrition-correction` for review.
Reuse the existing Sheet, Stepper, Button and segmented control. Keep
the route and return context in navigation, transient input in the editor
and persisted state in Dexie through repositories and `useLiveQuery`.
Share unit conversion, portion scaling, usage ranking and correction logic
across callers. Extract these as needed, without a parallel UI framework.

**Visual review.** For every changed view inspect rendered screens alongside
the relevant handoff pages. Use empty and populated data at 320, 375, 390
and 430 CSS px and desktop, both themes, large text, landscape, long names,
keyboard up, loading, failure and retry. Check 44 px hit areas, separate
accessible names, focus order and return, Back, reduced motion, pinch zoom,
scroll position and the area above navigation. Keep system sans, tabular
digits, the 8/12/16 spacing scale and quiet grouped surfaces. No nested
interactive targets or color-only status. Inspect the built PWA for offline work.

**Release procedure.** Release in the order below. Technical independence
in the dependency table permits separate review. Each release includes
all earlier fixes. Repeat combined flows on the actual candidate and record
build, device, viewport, fixture, result and unresolved limitations in the
handoff. Never use the owner's browser data for testing.

| Candidate | Required phases | Combined acceptance before publishing |
|---|---|---|
| 2.0.1 | 1 | Boxing and four sets, Repeat, explicit independent session, two windows, offline resume, one finish. No storage format change. |
| 2.1.0 | 2–12 | All page 18 checks, full migration and rollback matrix, corrected and skipped history, group Undo, local dates and installed iPhone appearance. Recheck phase 1. |
| 2.2.0 | 13–16 | Weight, food, pinned activity, dense draft, continuous history and exercise management with existing links and offline reload. |
| 2.3.0 | 17–18 | Previously corrected meals, sparse and long histories, matching periods, exact loads and shared date selection. |
| 2.4.0 | 19 | Installed timer, offline interruption and one optional activity. Repeat the combined journal and recovery checks. |

For each candidate, verify a production update on the same disposable origin
from the previous release and relevant skipped releases. Check Later, Reload,
an open form, a blocked database window and offline cold launch. Check Safari
and an installed iPhone PWA before release. Emulation cannot establish
system bar behavior, keyboard clearance or locked-screen audio.

Before an owner upgrade retain a verified JSON export outside the browser
until the updated journal and a fresh export are confirmed. Stop release on
unexplained changes, failed round trips or unresolved loss risk. Rehearse
rollback on a disposable upgraded copy using a compatible build that retains
the highest shipped schema, readers, writer and access to new data. Never
downgrade IndexedDB or automatically restore an older file over later records.

When separately authorized, update `package.json` on `develop`, rerun the gates,
use the repository release subject pattern `chore: release vX.Y.Z`, fast-forward
`master`, tag the verified commit and check remote refs after an authorized
push. Stop on divergence or an existing conflicting tag. Deployment is separate.

#### Phase 1 — Workout destination

- **Goal.** Fix the split described on page 14 without changing saved history.
- **Changes.** Introduce a UI destination that can represent a matching
  draft separately from `TTrainingTarget`. Feed it from `readWorkout` and
  saved trainings. Share the decision across `set-entry-sheet`, Train,
  Progress, quick set logging and both `handleRepeat` paths. Present the
  matching draft first with exercise, completed count and a specific action.
  Keep saved parents selectable and New training explicit. Honor an explicitly
  targeted saved parent, edit or move. Keep standalone activities separate.
  Preserve the selected destination through exercise changes and Back.
  Re-evaluate on a date change. Never fall back to another parent on conflict.
- **Write path.** In `workout.repo.ts` validate generation, draft ID, date,
  revision, exercise, archive state and metric in the same transaction.
  Append one confirmed row to the last compatible block or append a new
  block. Preserve incomplete input, repeated blocks, notes and order. Reuse
  `copyRow`, `readConfirmed` and stable operation IDs on retry. Do not write
  a training, lock or set before finish. Return a distinct draft result to
  callers expecting a saved `TSet`. Refresh a clean editor and retain dirty
  editor conflict handling. Guard repeat Undo by generation, draft revision
  and row identity. Keep existing saved-set Undo intact.
- **Verification.** Extend `workout.test.ts`, `training-entry.test.tsx` and
  `e2e/journal.e2e.ts`. On 29.12.2026 log Boxing independently, complete
  three bench sets, add a fourth via Progress, reload offline and finish
  twice. Expect one visit and one ordered four-set workout. Test Repeat,
  another date, two parents, two editors, archive, discard, restore, failed
  write, retry, Undo, and a draft finished while the picker is open.
- **Done when.** No entry path silently splits a draft or absorbs a separate
  session. The original warning for unfinished sets still works.
- **Commit.** `fix: keep sets logged from Progress in the active workout`

#### Phase 2 — Recovery baseline

- **Goal.** Capture v2.0 behavior before changing food storage.
- **Changes.** Extend `src/test/redesign-fixture.ts`, `recovery.test.ts`,
  `food.test.ts` and `backup.test.ts` with deterministic v8 JSON and Dexie 7
  fixtures. Freeze the old wire shape independently of future serializers.
  Include products, both recipe methods, ingredients shared across dishes,
  older conflicting snapshots, unknowns, measured zeros, a saved meal,
  archive, custom meal, settings, presets and a partly entered workout.
- **Verification.** Restore the v4 fixture with 91 weigh-ins, 26 exercises,
  65 trainings and 775 sets. Compare all stores by primary key after the
  current export → clean profile → restore → export. Ignore only export
  metadata and local generation. Force a late replacement failure and
  verify the original database after reopening.
- **Done when.** A changed ID, link, position, timestamp, precision, lock,
  note, snapshot or draft field fails the comparison even if counts match.
- **Commit.** `test: capture populated food and workout backups before migration`

#### Phase 3 — Amounts and nutrition

- **Goal.** Give previews, recipes, logs and charts one calculation path.
- **Changes.** Extend `src/lib/nutrition/{food.types,nutrients,validate}.ts`
  with pure unit and portion helpers alongside the existing gram path.
  Keep entered amount and unit, resolved amount and basis, and the factor
  used. Scale each nutrient by resolved amount divided by 100. Pieces
  require a positive item-specific mass or volume. A basis switch needs an
  explicit verified conversion. Never equate grams and milliliters.
  Reject blank, nonfinite or nonpositive amounts, factors and yields.
  Accept comma and point decimals. Preserve unknown nutrients separately
  from zero. Keep full precision until display. Calculate a dish by summing
  each nutrient at actual ingredient amounts, then multiplying by 100 and
  dividing by the positive measured cooked yield in grams.
- **Verification.** Extend `food.test.ts`. Expect 250 g at 168 → 420 kcal,
  two 55 g eggs at 140 kcal and 12 g protein → 154 kcal and 13.2 g,
  200 ml at 50 → 100 kcal, and a 750 kcal batch yielding 500 g → 150 per
  100 g and 450 per 300 g. Test fractional amounts, wrong bases, missing
  factors, partial macros, overflow and display rounding.
- **Done when.** New and legacy gram calculations agree and no conversion
  changes an earlier measurement. Existing screens still work.
- **Commit.** `feat: calculate food portions from label units and piece sizes`

#### Phase 4 — Food history storage

- **Goal.** Make new data recoverable before enabling any new write format.
- **Changes.** Extend `FitDatabase`, `food.repo.ts`, nutrition types and
  validators, `backup.types.ts`, `parse-backup.ts`, `backup.ts` and the
  Settings restore preview together. Add version and correction stores,
  durable source/version references, recorded ingredient versions and
  yield, measured amounts, favorite state and a template application ID
  plus template reference. Keep an operation ID for single and grouped
  adds. Index reference lookups used in impact previews. Include every new
  store in export, validation, counts, atomic replace and wipe. Keep
  `meta.dataGeneration` local. Invalidate old actions and pending writes.
- **Compatibility.** Keep the database name, keys, origin and version chain.
  Use an additive upgrade. Preserve existing records, IDs, archive flags,
  free-form unit labels, factors, grams, snapshots and batches. Treat old
  logged grams as measured grams. Never reconstruct pieces, template usage
  or historical recipes from current defaults. Mark missing provenance
  explicitly. Preserve disconnected snapshots for review. Validate old
  files against their original rules before normalization. Retain strict
  rejection of malformed files and provide a validated representation for
  explicitly unresolved legacy snapshots. Keep raw recovery available.
- **Cutover.** Store the current definition as a baseline for future use.
  Keep recorded nutrition if it differs from a fresh calculation. Route
  all current saves through version-aware adapters, including edits,
  Repeat, archive and restore. Preserve existing snapshot behavior until
  the correction UI is ready. Protect new fields from older writers.
  Warn which collections an older restore will replace or remove.
- **Verification.** Exercise direct and skipped upgrades through Dexie 7,
  JSON 1–8 and the new format, including populated phase 2 data.
  Reject duplicate IDs, bad version references, invalid conversions,
  corrupt rollback data and unsupported versions before replacement.
  Abort during upgrade and late restore. Reopen, compare originals,
  retry, export and restore all stores. Test a blocked old tab and stale
  editor after wipe or restore. Recheck draft recovery.
- **Done when.** No historical total changes on upgrade. All new data
  survives round trips, including unknowns and evidence of unresolved links.
- **Commit.** `feat: preserve food versions and measured servings in backups`

#### Phase 5 — Correction preview

- **Goal.** Compute the exact effect of a correction without writing.
- **Changes.** Add a pure impact calculation under `src/lib/nutrition/`.
  Traverse stable source IDs across versions, archived records included.
  Apply only edited fields. For a dependent calculated dish use the
  ingredients, units and yield of that recorded version. Process each
  version once in dependency order. Manual dishes have no upstream
  dependencies. Derive before/after portions, meal and day totals,
  affected dates and counts. Keep skipped IDs and reasons separately.
  Capture all inputs needed to detect a stale preview.
- **Safety.** A verified direct link permits changing the specified label
  field across prior snapshots, even if its old values differ. Preserve
  untouched nutrients and measured amounts. Where the required composition
  of an old dish is unknown, keep its original snapshot and list the
  omission. Reject cycles and missing required conversions in a proposed
  calculation. No name matching or silent partial writes.
- **Verification.** Reproduce page 10 for 168 → 180 kcal per 100 g.
  On 20.12.2026 the 250 g and 150 g portions move 420 → 450 and
  252 → 270. Breakfast becomes 616, the day 1,288 → 1,336 and protein
  remains 108.6 g. On 10.12 the old 160 kcal version at 200 g moves
  320 → 360. Expect three entries, two dates and +88 kcal. Test a shared
  ingredient in two dishes, archived versions, identical names, an
  unresolved old recipe, an unknown field, zero and a dependency cycle.
- **Done when.** Preview is deterministic, leaves storage unchanged and
  accounts for each linked record exactly once as updated, unchanged or skipped.
- **Commit.** `feat: preview nutrition corrections across linked food history`

#### Phase 6 — Correction and Undo

- **Goal.** Persist precisely the reviewed change and make it reversible.
- **Changes.** Add a correction repository in `src/lib/db/`. Keep the
  snapshot guard in ordinary `savePortions`. Inside one Dexie write
  transaction check generation, operation ID, versions, linked membership
  and revisions again, including newly added portions. Recompute the
  preview and require a fresh review if it changed. Save affected sources,
  dependent versions, portions and the durable correction record together.
  A retry of the same operation must return the original result once.
- **Undo.** Verify that the operation still applies to every affected
  record and dependency. Restore exact prior business values together,
  advance concurrency revisions and mark the operation reversed. Reject
  conflicting later changes as a whole. Preserve audit data after reload
  and backup. A restored file must never revive a callback from the
  replaced journal. Reuse live queries to update all derived totals.
- **Verification.** Test page 10 through save, reload, Undo and reload.
  Add a second-window linked log after preview, change a dependency,
  double-submit, retry after a lost response and attempt stale Undo.
  Inject quota and late transaction failures. Compare all stores including
  audit data and prove an aborted write leaves no partial change.
- **Done when.** Stored effects match the approved preview or the entire
  operation refuses to apply. Keep these APIs internal until phase 7.
- **Commit.** `feat: save and undo linked nutrition corrections atomically`

#### Phase 7 — Food definitions

- **Goal.** Make Product, Dish and Meal template understandable and distinct.
- **Changes.** Extract creation, details and correction review from
  `food-journal/food-log.tsx` and `food-editor.tsx` into focused components.
  Give Product an optional brand, label basis, nutrients, usual serving and
  optional piece factor. Present `manual` and `recipe` as one Dish form
  with Known nutrition and Ingredients methods. Keep compatible input
  when switching and confirm before discarding incompatible input.
  Show actual ingredient quantities, batch totals, yield and live preview.
  Keep the existing saved meal creator reachable until phase 10 replaces it.
- **Details.** Show full name, method, basis, ingredient list and yield
  where applicable, usual portion, calories, macros, usage links, Add to
  meal, Edit nutrition, Duplicate and Archive/Restore. Use the same portion
  controls for every supported unit. Update existing journal rows, Repeat, templates and
  ingredient selection to read basis-aware quantities before allowing
  new units. Keep the original unit and resolved quantity visible on entries. Separate entry editing
  from source editing. Edit nutrition shows the phase 5 review, skipped
  rows and Save and update all. Offer Duplicate instead with a new ID,
  valid ingredient references and no past logs. Preserve the original.
  Offer correction Undo from confirmation and again from correction
  history in details after the toast expires.
- **Verification.** Test both methods, serving changes, rename, archived
  references, duplicate, cancel, correction failure and retry. With a fixed
  clock verify page 10 in Journal, Today, macro shares, protein progress,
  comparisons and old chart periods. Check the same views after Undo.
- **Done when.** A changed default never rewrites an earlier quantity.
  All food creation and editing paths display and validate the same values.
- **Commit.** `feat: manage products and dishes with reviewed nutrition edits`

#### Phase 8 — Library

- **Goal.** Separate reusable item management from meal logging.
- **Changes.** Give Food Journal and Library tabs. Preserve existing links
  and route the old library entry point into the new view. Add search,
  All/Products/Dishes/Templates, sort, Show more, archive and restore.
  Use a shared selector for Library, picker and eligible ingredients.
  Search the complete active collection by name and brand before paging,
  retaining explicit filters. Deduplicate by ID. Pinned items lead in
  every sort. Rank remaining items by saved occurrences, latest use, name
  and ID. Never derive frequency from the last 100 rows alone. Exclude
  canceled, deleted and undone uses. Count a template application once,
  independently of member uses. Derive this from recorded application IDs
  with surviving entries. Do not assign historical batches to a template. Pinning cannot add a use.
- **Visuals.** Follow page 3. Two columns, small type icon and separately
  tappable star, 17–18 px semibold name over two lines, 12 px type,
  15–16 px calories and 13–14 px serving/protein. Align row metrics.
  Let large text grow tiles or use one column. Expose full names in
  details and accessible labels. Preserve query, filter, sort, loaded
  batch, scroll and focus on return. Header plus creates food.
- **Verification.** Seed 150 items with long names, duplicate names and
  usage beyond 100 logs. Pin a frequent item, unpin, search the last
  batch, sort alphabetically, open details, go Back, archive and restore.
- **Done when.** Every matching ID appears once and a star tap never
  opens details or alters the journal.
- **Commit.** `feat: add a searchable food library with favorites and usage sorting`

#### Phase 9 — Journal and quick add

- **Goal.** Save a familiar portion in one tap while retaining context.
- **Changes.** Group `FoodJournal` by meal with daily energy, optional
  protein goal, meal energy and protein, item calories and secondary
  quantity/protein. Use compact empty headers, dividers and a visible
  action menu for Repeat and Delete. Retain custom sections, edit, move
  and delete Undo. Share one picker across the meal plus, Today and Log.
  Carry date, meal and return location through browse, details and creation.
  Ask only for missing context. Do not silently choose Breakfast.
- **Interactions.** Dedicated plus commits the displayed usual serving.
  A missing serving or conversion opens the required fields. The name
  opens an adjustable preview with compact steppers, direct entry and
  Change selection. Entry edits change only quantity, date or meal and
  expose Edit source. Keep another add within reach without reopening the
  picker. Provide accessible feedback and Undo inside an open modal and
  above navigation after close. Disable only while pending, reuse the
  operation ID for retries and issue a new one for an intentional second add.
- **Verification.** Backdate a Snack and add two eggs. Expect 1,288 →
  1,442 kcal and 108.6 → 121.8 g protein. Undo only that add. Tap the
  name and change to one egg for 77 kcal and 6.6 g. Cancel leaves totals
  unchanged. Check rapid taps, a deliberate second addition, quota retry,
  a changed piece factor, Archive, Back and the keyboard on a small phone.
- **Done when.** Picker, Journal, Today and Progress agree on the selected
  day. No management buttons compete with logging.
- **Commit.** `feat: log usual food portions from a shared meal picker`

#### Phase 10 — Meal templates

- **Goal.** Save and repeat a meal without coupling later portions.
- **Changes.** Add Save as template to the meal menu. Preview name,
  individual portions, counts and totals before saving. Keep existing
  saved meals editable as templates. Replace the old creation options
  with Product and Dish plus a short template explanation and Go to
  journal. Repeat copies a chosen meal into a chosen meal/date. Keep
  normal individual Repeat. A template plus adds the complete group.
  Its name opens all quantities for adjustment first. Flag unavailable
  items for review. Never silently omit a member.
- **Persistence.** Write independent linked entries in one operation.
  Separate template ID, application ID and individual row IDs, even
  for a one-item template. Undo only the unchanged operation as a group
  with revision and generation checks. Editing a logged member leaves
  the reusable definition alone. Update ranking on add, delete and Undo.
- **Verification.** Page 7 breakfast gives three entries, 586 kcal and
  50.1 g protein. Test two applications on one day, a moved member,
  archive, failed middle write, retry, stale Undo and export/restore.
- **Done when.** Repeating or applying twice produces independent groups.
  Undo cannot delete an unrelated or subsequently edited entry.
- **Commit.** `feat: save meal templates and undo grouped portions together`

#### Phase 11 — Local dates

- **Goal.** Make dates unambiguous in every part of Fit.
- **Changes.** Centralize full `DD.MM.YYYY`, compact `DD.MM`, weekday
  and range formats in `src/lib/dates/date-format.ts`. Show both years
  across year boundaries. Keep Today and Yesterday where helpful.
  Audit screens, confirmations, accessible names, chart ticks, readouts,
  toast messages, date fields and backup previews for raw ISO strings.
  Use a shared formatted trigger for local date pickers where the native
  input's visible order depends on device locale. Keep native selection,
  keyboard access, valid bounds and focus return. Leave storage, timestamps,
  hashes and backup filenames unchanged.
- **Verification.** Extend `dates.test.ts`, `use-today.test.tsx` and browser
  tests. Check 31.12.2026–01.01.2027, leap day, local midnight, time zones
  on either side of UTC, Cancel and Back, and a backdated save on iPhone.
- **Done when.** A selected local day remains the same after reload,
  editing and export. Every app-rendered full date uses the agreed format.
- **Commit.** `feat: use day-first local dates across Fit`

#### Phase 12 — Appearance and Settings

- **Goal.** Address the light system strip and home indicator crowding
  reported on page 12 while keeping every Settings action accessible.
- **Changes.** Reproduce before choosing the fix. Examine `index.html`,
  the manifest in `vite.config.ts`, `src/index.css`, `JournalActions`,
  `mode-nav`, sheets, toast and page padding. Synchronize document
  background, theme color and native control appearance with the effective
  System/Light/Dark choice on load, resume and changes. Evaluate
  `viewport-fit=cover`, status-bar configuration and safe-area insets
  together. Avoid double padding and keep the last action scrollable.
  Preserve manifest identity, scope and launch URL.
- **Settings.** Follow the grouping on page 12. Keep appearance visible,
  combine optional goals, save valid committed edits with brief feedback
  and preserve pending text on failure. Clearing a goal stays possible.
  Retain storage status, persistence, export, validated restore and recovery.
  Isolate destructive actions and require confirmation.
- **Verification.** Extend `settings.test.tsx` and `settings-repo.test.ts`.
  Check opposite system and app themes, launch, resume, rotation, keyboard,
  offline update and larger type in Safari and an installed iPhone PWA.
  Compare before/after screenshots with the reported capture.
- **Done when.** No unreadable system area, obscured label or inaccessible
  control remains on the tested device. Complete the 2.1.0 release checks.
- **Commit.** `fix: align iPhone system areas and Settings with the selected theme`

#### Phase 13 — Today

- **Goal.** Make daily readings and actions easier to reach (page 13).
- **Changes.** In `today`, `FoodSummary` and `journal-shell` keep weight
  first with its actual date, a wider 30-day sparkline and a link covering
  the card surface. Log weight is an independent button. Give calories
  and protein comparable emphasis, preserve an optional goal and use
  the shared picker. Show Resume before Start for an existing draft.
  Use a named one-tap shortcut for a pinned, active session exercise.
  Reuse `recentExercises`, `addSetWithUndo` and the explicit separate
  training path. Fall back to Log activity. Keep other sports reachable.
- **Verification.** Test empty and populated Today, a latest measurement
  before today, missing protein, several pinned sports, unpin/archive,
  accidental double tap, Undo and a simultaneous strength draft.
- **Done when.** Logging weight never opens Progress. Boxing creates
  one independent visit and leaves the draft unchanged.
- **Commit.** `feat: expand daily trends and add a pinned activity shortcut`

#### Phase 14 — Workout rows

- **Goal.** Fit a working set of rows on a phone without losing recovery.
- **Changes.** In `workout/workout.tsx`, `workout-row.tsx` and
  `set-entry-sheet` use one header per exercise block, set number,
  comparable previous result, kg before reps, compact completion check
  and Add set. Use metric-specific fields for reps, time and attendance.
  Keep notes and remove in accessible row actions. Allow collapse of
  completed blocks. Preserve draft order, raw values, copy behavior,
  incomplete warnings and the phase 1 destination.
- **Verification.** Repeat the four-set regression with repeated blocks,
  mixed metrics, keyboard open, collapsed sections, interruption, reload,
  stale editor, storage failure, retry and one finish. Inspect at 320 px.
- **Done when.** Entering a set requires no detail navigation and no
  input is lost on collapse, resume or a canceled exit.
- **Commit.** `feat: compact active workout rows and exercise actions`

#### Phase 15 — Training history

- **Goal.** Reach the previous workout by scrolling (page 15).
- **Changes.** Make History in `exercises-screen` a continuous list
  grouped by local week with compact counts and session summaries.
  Collapse empty weeks, retain named empty parents without inflating
  counts, and load older groups progressively. Keep dates, durations,
  details, edit, move, archive and Undo. Keep Log set in exercise actions
  and remove duplicate top-level controls. Preserve week links, selected
  period, existing weekly chart and swipe access in the week view.
  Restore the loaded range, scroll and focus after returning.
- **Verification.** Extend `training-week.test.tsx`, `navigation.test.tsx`
  and `e2e/period-pager.e2e.ts`. Test sparse years, same-day sessions,
  long titles, a moved workout, empty weeks, vertical scroll versus swipe
  and returning from a deep detail.
- **Done when.** Recent sessions are one scroll away and historical week
  navigation still reaches the intended entries.
- **Commit.** `feat: browse training history by scrolling through weeks`

#### Phase 16 — Exercise management

- **Goal.** Keep management in Train and comparison in Progress.
- **Changes.** Extend `exercise-filters`, `exercises-screen`,
  `src/lib/stats/library.ts` and `exercises.repo.ts` for name search,
  muscle group filtering and bulk assignment. Hide repetitive Unclassified
  labels while retaining the filter. Reuse pins, archive and metric locks.
  Recheck selection IDs and revisions or current values in one transaction
  before a group change. Keep notes, history and draft references intact.
- **Verification.** Expand `exercise-repo.test.ts` and `exercises.test.tsx`
  with 26+ names, hidden selections, mixed groups, archived rows, stale
  edits, failed writes and return from details. Verify pin changes on Today.
- **Done when.** Only the intended exercises change. No missing or
  partially updated group can pass as a successful bulk action.
- **Commit.** `feat: manage exercise groups and pins from Train`

#### Phase 17 — Weight and exercise progress

- **Goal.** Make the latest result, record and selected range easy to
  distinguish on pages 13 and 15.
- **Changes.** Refine `weight-trend`, `exercise-progress`, the Progress
  variant of `ExercisesScreen` and `charts/trend.tsx`. Add compact period
  navigation, calendar access, intermediate dates, readable axis steps,
  pointer and keyboard inspection with raw values, units and trend.
  Keep all observations selectable. Preserve the trailing seven-calendar-day
  mean before clipping, raw dots, independent latest date and period stats.
  Lead Exercises with pinned mini trends, Manage, Browse all and Weekly
  overview. Retain Advanced exact-load filtering and detail links.
- **Verification.** Extend `trend.test.ts`, `records.test.ts` and
  `charts.test.ts`. Verify 91 weigh-ins with latest 85.4 kg, bench best
  74 kg versus latest 70 kg, same-day ties and distinct exact loads.
  Use actual fixture reps. Check reps, longest hold, visit frequency and
  missing durations separately. Test a single point, no data, sparse
  dates, a long history and switching periods after inspection.
- **Done when.** Range changes cannot relabel a personal best as the
  latest observation. The selected point always leads to the correct day.
- **Commit.** `feat: refine weight charts and compare pinned exercise trends`

#### Phase 18 — Nutrition and comparisons

- **Goal.** Compare equivalent time spans with visible coverage (page 16).
- **Changes.** Extend `calendarBounds`, `nutritionPeriod` and
  `periodOverview` in `src/lib/stats/overview.ts`, then `insights` and
  shared chart controls. Lead with protein against the optional goal,
  then label calories, then macro energy shares. Move the 4/4/9 explanation
  into accessible information. Show selected day and each nutrient's known
  days. Leave gaps for missing observations, distinguish incomplete
  logging and preserve zeros. Use label kcal for totals.
- **Periods.** Pair elapsed weekdays with the same prior weekdays.
  For month-to-date match elapsed day numbers within the shorter month,
  show the actual dates and keep completed calendar periods intact.
  Label both coverages. Skip differences with an unknown operand.
  Use a common time axis and day selector for weight, energy, protein
  and training markers with separate units and scales. Include a four-week
  comparison and return to the originating tab. Avoid causal claims.
- **Verification.** Extend `period-review.test.ts`. Compare 28–29.12.2026
  only with 21–22.12.2026. A prior Wednesday visit must not count.
  Verify two sessions on one active day, a leap February, a year boundary,
  six logged days, missing macros, zero energy and correction/Undo refresh
  while inspecting a historical date. Two days at 100 and 140 g average
  120 g regardless of unlogged dates. Label kcal 130 stays distinct from
  125 kcal implied by 10 g protein, 10 g carbs and 5 g fat.
- **Done when.** Each figure has an interpretable unit, denominator and
  time span. Shared selection never invents or interpolates missing data.
- **Commit.** `feat: compare nutrition and training across matched periods`

#### Phase 19 — Round timer

- **Goal.** Improve distance readability and deliberate exit (page 17).
- **Changes.** Keep the three compact tiles, direct entry, preparation,
  named presets, Save preset and compact sound/vibration switches in
  `round-timer`. Highlight the selected preset. In focus mode prioritize
  remaining time, phase, round count, next interval and reachable Pause.
  Offer resume, reset and explicit end without accidental logging.
  Retain elapsed-time calculations in `src/lib/timer/rounds.ts`, local
  signals, muted restart, fullscreen fallback and one optional activity
  save through `ActivityLog`. Keep the activity independent of any draft.
- **Verification.** Extend `rounds.test.ts` and the browser timer cases.
  Six 03:00 rounds, five 01:00 breaks and 00:10 preparation give 23:10
  elapsed and 23:00 eligible activity. Test no trailing rest, zero rest,
  warning at ten seconds, delayed callbacks, pause, reset, muted restart,
  denied audio, interruption, skip and double save. On the installed
  iPhone check lock, calls, foreground return, offline cues and rotation.
- **Done when.** Timing recovers without replaying missed cues. Reset or
  exit creates no activity. Completion creates at most one per confirmed
  save. Document actual device limits without promising background alerts.
- **Commit.** `feat: add a focused round timer with deliberate exit controls`

### Phase dependencies

Direct implementation dependencies only. The release checks above are
cumulative. Parallel examples describe independent changes, with shared
files integrated and tested together before release.

| Phase | Depends on | Blocks | Parallel with | Nature of the dependency |
|---|---|---|---|---|
| 1 | — | 14 | 2, 3, 11 | Dense rows must exercise the corrected destination paths. |
| 2 | — | 4 | 1, 3 | Migration needs an independent old-format reference. |
| 3 | — | 4 | 2, 11 | Storage validation needs the new amount rules. |
| 4 | 2, 3 | 5, 8 | 11, 12 | Preview needs version links. Ranking needs usage and pin fields. |
| 5 | 4 | 6 | 11 | Commit must validate the exact preview. |
| 6 | 5 | 7 | 12 | User-visible correction needs guarded save and Undo. |
| 7 | 6 | 8, 9 | 11 | The picker must open working details, creation and portion controls. |
| 8 | 4, 7 | 9 | 11 | Library tiles open the definition details from 7 and use usage fields from 4. |
| 9 | 7, 8 | 10, 13 | 11 | Templates and Today reuse the same picker and context. |
| 10 | 9 | — | 12 | Meal actions need the selected group and operation identity. |
| 11 | — | 17, 18 | 1, 3 | Chart labels and shared selection use the common date formats. |
| 12 | — | — | 4, 10 | Appearance uses existing settings and system state. |
| 13 | 9 | — | 14, 15 | The daily food shortcut reuses the shipped picker. |
| 14 | 1 | — | 13, 16 | New rows must preserve the draft destination and recovery. |
| 15 | — | — | 13, 14 | Existing saved records already support week grouping. |
| 16 | — | — | 14, 19 | Pins and groups already exist on exercises. |
| 17 | 11 | — | 16, 19 | Existing records and pins supply metrics. Date labels come from 11. |
| 18 | 11 | — | 19 | Existing day aggregates support the comparison. Use the shared date format. |
| 19 | — | — | 16–18 | Existing timing, settings and activity APIs are sufficient. |

### Open questions

| Question | What's unclear | Why it matters | Needed by | How it gets answered | If still open then |
|---|---|---|---|---|---|
| Which iOS setting causes the strip? | The capture alone cannot isolate viewport, manifest or runtime appearance. | Launch and resumed appearance may differ. | Phase 12 | Vary one setting at a time in Safari and the installed build on the affected device. | Hold 2.1.0 until the visible defect is resolved and verified. |
| Which signals survive suspension? | Device and OS may silence or delay cues. | Users must know when the timer is reliable. | Phase 19 | Record foreground, background and lock behavior with audio and vibration independently. | Require correct elapsed time on return and limit claims to observed behavior. Keep the device check pending. |
