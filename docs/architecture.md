# Architecture

## Runtime

Fit is a Vite SPA with React and TypeScript. [main.tsx](../src/main.tsx)
mounts `App` in StrictMode. wouter uses hash routes. The home route is `#/today`.
The bottom tabs open Today, Train (`#/exercises`), a Log dialog, Food
(`#/food`) and Progress (`#/weight` with additional `#/progress/*` views).
Details use `#/exercises/:id` and `#/trainings/:id`. One draft opens at
`#/workout` and the round timer at `#/train/timer`. Settings opens through
the header gear. Unknown routes return to Today. The app runs locally.

Exercise detail, settings and the timer load on demand. The production worker
precaches their chunks alongside the main entry. A shared database gate handles
loading, blocked upgrades and storage errors once across the journal.

The app's hash-location hook in `src/lib/navigation/` keeps view and period
parameters inside the fragment, for example `#/weight?view=weeks&end=2026-10-19`
or `#/exercises?view=library&archived=1`. It supplies path and raw search separately
to avoid decoding nested return paths twice. A weight week opens through
`view=week&week=YYYY-MM-DD`, with the overview window retained in `end`.
Detail links carry validated in-app `from` paths. Main tabs remember the last
overview URL; temporary scroll and focused-link positions restore after live
data is ready. Period changes replace history, while opening details pushes it.

`AppShell` renders inside the router. Its header stays fixed at the top; the
bottom tabs switch sections and Log opens an entry sheet. The shared
[PeriodPager](../src/components/period-pager/period-pager.tsx) uses Embla Carousel
8.6.0 for touch navigation across full periods, including their history lists.
Embla owns axis detection, non-passive horizontal touch handling, momentum,
boundary resistance and suppression of a drag's follow-up click. Links and
buttons accept drags; fields, editable content, disclosure summaries and
explicit `data-pager-ignore` regions keep their own gestures. Open sheets block
background drags. Mouse and keyboard users use visible arrows. Only the current
slide is accessible; neighbors are inert and hidden from assistive technology.
Period state commits after settling, then a layout effect rebuilds the adjacent
periods and recenters before paint. Reduced-motion jumps also listen for select,
because Embla updates its selected index after emitting settle on a jump.
A ResizeObserver fits the viewport to the committed slide; content-height changes
do not restart a drag. Width changes and app interruptions reset the carousel.

Shared motion values live in `src/index.css`. Tab indicators measure the selected
control and follow size changes; saved-row feedback alternates CSS animations
without remounting inputs or delaying writes. Screens fade after live data loads.
Sheets keep native dialog focus and immediate dismissal. Reduced motion removes
automatic transitions while leaving direct pointer tracking responsive.

`ToastProvider` sits above the routes. Each screen is inside
[DatabaseGate](../src/components/database-gate/database-gate.tsx), which
opens IndexedDB. `StorageErrorBoundary` catches failed live reads as well as
render errors; the header navigation remains available. `GenerationScope`
observes the data generation and keys its children by it. Restore and wipe
therefore remount screens, close sheets and discard edit state. Action toasts
are dismissed; ordinary messages can remain.

Screens read repositories through `useLiveQuery` from dexie-react-hooks.
Forms keep their own input state and await repository writes before reporting
success. Derived summaries and chart data stay outside the database.

## Database and writes

[db.ts](../src/lib/db/db.ts) defines the `fit` Dexie database, schema version
7. Version 7 adds round presets to settings. Version 6 adds foods and
foodLog. Version 5 adds drafts keyed by active. Version 4 closes older writers
before setting appearance, grouping or activity durations. These optional values
default to system, unclassified and unknown. Version 2 gives existing exercises the `total` progress view. Version 3 adds
trainings and links existing sets to one training per recorded date. It preserves
original set fields, ids and timestamps, including records for missing or
archived exercises. IndexedDB stores these tables:

| Table | Primary key | Other indexes / purpose |
| --- | --- | --- |
| `weightEntries` | `id` | Unique `date` |
| `exercises` | `id` | Exercise name, metric, permanent lock, selected load, progress view, archive date |
| `sets` | `id` | `exerciseId`, `trainingId`, `date`, `[exerciseId+date]` |
| `trainings` | `id` | `date`; optional name and note |
| `drafts` | `key` | One active workout with revision, blocks and editable rows |
| `foods` | `id` | Revisioned products, recipes and saved meals |
| `foodLog` | `id` | Local date, creation time, batch, grams and nutrient snapshot |
| `settings` | `key` | Weight and protein goals, appearance, presets and last export time |
| `meta` | `key` | Internal `dataGeneration`, defaulting to zero |

New weight entries, exercises, trainings and sets get UUIDs and UTC ISO created/updated
timestamps. Dates are local `YYYY-MM-DD` keys, not UTC instants. Date helpers
validate calendar dates and do calendar arithmetic; `useToday` refreshes once
a minute and when the page becomes visible.

[Repositories](../src/lib/db) enforce these rules:

- One weight per date. Interactive saves compare the source and destination snapshots and generation inside the transaction. Saving an occupied date replaces its values. Moving
  an existing entry onto another entry's date removes the occupant in the
  same transaction and keeps the moved entry's id.
- Body and goal weights use tenths of a kg; set loads and selected loads use
  hundredths. Rounded values must still be finite and positive. Reps and
  seconds are positive safe integers; unused metric fields are null, so a
  `session` can carry an optional duration in seconds.
- The first set and `metricLockedAt` are written together. The lock remains
  after every set is deleted. Archived exercises keep their history, but
  adding or editing their sets is refused.
- Every set belongs to a training on the same local date. A first entry can
  create its training in the same transaction. Existing trainings always require an explicit target. Moving a training moves its entries atomically,
  and is refused if a child exercise is archived. An empty training without
  a name, note or duration is removed when its last entry leaves.
- Training-delete undo restores the whole group only if its ids are vacant,
  existing exercises still fit, and the generation is unchanged. Entry undo
  restores a parent removed by that same delete, but never one deleted later.
  Undo can restore archived exercise history.
- Delete undo restores the original record only if its id is vacant. Weight
  undo also needs a vacant date; set undo requires a matching metric when its
  exercise exists and preserves legacy orphan records otherwise. Archive undo
  checks the archive timestamp, and repeat-set undo checks that the set's payload
  is unchanged.
- All undo operations check the captured generation inside their write
  transaction. Restore and wipe increment it in the same transaction as the
  data change, preventing old undo actions from changing replacement data.

## Derived data and charts

[Stats](../src/lib/stats) use local calendar boundaries. Weight summaries
keep the global latest separate from range values. The trailing mean reads
the six preceding calendar days before clipping the plot. Exercise charts
use daily maxima across loads or attendance over clipped calendar buckets.
Advanced filters retain the saved total/best preference and exact load.
The journal uses each logged portion's snapshot. Periods average known daily
totals independently per nutrient. A meal's ingredients share a batch ID.
Weekly and monthly comparisons keep counts and durations separate from loads.

Training History groups records by their explicit training, newest days
first, including archived exercise history. Session frequency stays separate
from the number of training groups. Training summaries keep weighted reps at
different loads separate and never combine different metrics. A name-less
training uses its session exercise names as a title, or “Training” when none
exist. `getTrainingDayCounts` counts the trainings with at least one entry on
each day of a week; the week chart and its training total both use it, so a
training left without entries stays listed but is not counted. Library lists
active exercises alphabetically, each with a summary of its latest training.
Legacy entries whose exercise is missing remain visible as “Unknown exercise”
in training detail. They are read-only individually; deleting their training
still removes the complete group and Undo restores the orphan rows unchanged.
Migration never cleans them up.

[Chart helpers](../src/lib/charts) map real calendar days to x coordinates
or to day/week slots, pad value domains and generate ticks and SVG points.
Full charts use a nonnegative domain, visible raw points or bars and a text
readout with keyboard selection. The exercise `total` view draws a bar chart
from `getProgressBars`, which ends at today and switches to
weekly bars over 60 days, or always for sessions; the `best` view and weight use line charts. See the [chart rules](roadmap.md#chart-rules)
for sparse data and the Month/Weeks/All goal-line behavior.

## Backup and storage

[Backup](../src/lib/backup) exports all eight user stores in one readonly
transaction, excluding `meta`. Files use `app: "fit"`, `schemaVersion: 8`
and the name `fit-YYYY-MM-DD.json`. Schema 3 added the `session` metric;
schema 4 adds trainings. Readers accept versions 1 through 8; schema 1
exercises get the `total` progress view. Older files receive one training per
recorded date after validation, using the same conversion as the database
upgrade, so preview counts match the restore. Schema 4 validates training
references and matching dates. Parsing has no writes: it validates exact
fields, values, ids, dates, references, metric locks and settings, and returns
at most 20 errors. Timestamps must match `toISOString()` form so string-based
ordering remains valid. Invalid values are rejected, never rounded on import.

JSON v5 adds appearance, exercise grouping, pins and durations. Version 6
includes the singleton draft and positions. Version 7 adds the personal library,
portion snapshots and protein setting. Version 8 adds named interval presets.

The workout editor queues writes against draft ID, revision and data generation.
Finish writes confirmed rows, ordered by block and row, with the training and
metric locks and deletes the draft atomically. Legacy rows remain ordered by
timestamp then ID. Older backups can be restored without an active workout.

Export validates the serialized snapshot. If legacy records fail validation,
Settings offers the complete raw file for recovery and displays the errors.
Strict restore requires a valid file. Internal generation counters stay local.

Settings validates a selected file before showing its name, date and counts.
Only the latest file read may publish a preview or error. Confirmation fully
replaces the data in one transaction over all eight stores plus `meta`;
failure rolls everything back. Wipe clears those tables and increments the
generation. The storage helper reports persistent-storage support and asks
for it when requested; JSON backups remain separate from that browser choice.

Never lower the Dexie schema version; a rollback release keeps the current
schema. Another window upgrading the database closes this connection and shows
a Reload notice. A blocked upgrade asks the user to close other Fit windows.
Neither path resets or deletes the database.

## PWA updates

`vite-plugin-pwa` (configured in [vite.config.ts](../vite.config.ts)) uses
`generateSW` with `registerType: "prompt"` and `injectRegister: false`. The
service worker precaches the app shell and local assets (`js`, `css`,
`html`, `svg`, `png`, `woff2`), so a reload works offline after the first
visit; user records remain in IndexedDB. The UI uses system fonts offline.

[UpdateBanner](../src/components/update-banner) registers the worker with
`useRegisterSW`. When a new version is waiting, it shows a banner under the
header with Reload and Later. Nothing reloads until Reload is tapped, so an
entry that is being typed is never lost; an open sheet is modal and covers
the banner until it closes. Reload activates the waiting worker and reloads
the page.

The manifest uses the name "Fit", `start_url: "/#/today"`, the neutral ground
color for theme and background, and the icons in [public](../public).

A set logged from Progress, Repeat or Train can target the active workout
on the selected date. A confirmed draft row uses the current workout ID,
revision and generation. Only Finish writes it into saved training history.
A standalone activity remains separate.

Dexie 8 preserves current food definitions in `foodVersions` keyed by
source ID and revision. JSON 9 includes versions and the correction log.
Readers validate v1–8 against their original formats. Older portions keep
their grams and snapshot without guessing recipe versions. New portions
can carry the entered quantity, unit, conversion and resolved label amount.
The legacy numeric field `grams` holds the resolved amount in the specified
basis (grams by default). A disconnected local snapshot is marked for review.

A reviewed correction replaces only changed label fields across linked
versions in one transaction. Calculated dishes use their own recorded
ingredients. A legacy portion with no reliable recipe stays unchanged.
Correction history retains prior values for Undo after reload. Changes to
the affected records invalidate Undo. Ordinary portion edits preserve
the stored nutrient snapshot.

A meal template stores food references and measured amounts. Applying one
assigns an application ID in `batch` even for one member and a distinct
`templateId`. Each member keeps its own ID and snapshot. Repeat copies
portions without inferring template identity. Group Undo verifies every
saved member and the data generation before a single transactional delete.

Progress compares elapsed weekdays and elapsed month days, capped at
the shorter month. Completed calendar periods keep their full lengths.
Four weeks means 28 days ending on the chosen date versus the preceding
28 days. Each nutrient mean uses only days with a known total. Label
energy is independent of macro energy. The shared day cursor has a single
calendar axis, independent scales and no values across missing days.

Dexie 9 adds foodDays keyed by local date. Only explicit Incomplete flags
need a record. Automatic status requires no writes at midnight. JSON 10
includes these flags alongside versioned foods and correction history.
Readers keep the original formats for v1–9 and start with no exclusions.
Export, restore and wipe include the day store in the same transaction.
A failed restore preserves every table and the active data generation.

Correction review checks the source revision, recipe dependencies and
recorded amounts again in the write transaction. Changing a product label
updates the specified nutrients across linked versions. Each dependent
dish uses its recorded quantities and yield. Correcting a recipe directly
uses the revised ingredient profile for verifiable linked versions. The
journal keeps unverified older snapshots, listed separately in review.
A different composition for future use gets a separate food ID. Undo
restores the recorded definitions and entries together after rechecking
revisions, references and the data generation. A later repeat that uses a
corrected source version prevents rollback while it depends on that version.
Undo for a deleted portion also checks the source recorded at deletion.

Dexie 10 adds portionDrafts keyed by journal entry ID. Existing rows stay
unchanged. JSON 11 includes these drafts, optional local workout start times,
independent progress ranges and optional daily totals on correction records.
The v1–10 readers retain their original table sets. A restore replaces
drafts and committed data together and advances the data generation.

Each new correction stores the reviewed day and meal totals in the same
transaction as the food versions. Change history displays these snapshots
even after later journal edits. Reverting records a separate timestamp.
Older events show only the known entries and values.

A journal entry can have one local editing draft per ID. The editor keeps
the raw number and exact amount separate and queues writes in input order.
Each write compares the preceding draft and data generation. Save compares
the original entry and removes the draft in the same transaction. Closing
the editor keeps the draft accessible from Food. Cancel discards it.
A source correction commits independently and refreshes the saved baseline
of the pending edit. Changing the amount per piece requires a choice between
the measured amount and the piece count.

A workout started today records the local start time as HH:mm. The field
is editable and optional. A date change in the active draft clears the
time for manual entry. Finish carries the value into the training.
The exercise chart and destination picker use the same session summary.
Training history, Weekly overview and Repeat use the same labels.
Missing times remain unknown. Identical summaries on the same date
use a distinguishing ID suffix. Selection and navigation use full IDs.

## Nutrition breaks

Dexie 11 adds foodBreaks. Each record stores an ID, revision, inclusive
local start and end dates, and exception dates. A break masks earlier
foodDays flags. An exception uses the underlying flag or Automatic when
absent. Ending a break reveals the underlying status. Meal writes never
modify either table.

The schedule repository compares both tables and the data generation
inside the write transaction. JSON 12 adds foodBreaks to the atomic export,
replacement and wipe paths. Readers for versions 1–11 supply an empty
schedule and retain existing flags. Reject overlapping ranges, duplicate
IDs and invalid exceptions before replacement.
