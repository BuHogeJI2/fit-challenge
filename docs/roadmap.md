# Roadmap

## Product

A personal fitness tracker for one person. Today fronts the journal. Bottom navigation offers Today, Train, a shared Log action, Food and Progress. Recording and analysis cover these areas:

- **Weight**: log body weight, look back by date, compare values, and see how
  it changes on a chart.
- **Exercises**: keep your own list of exercises, log sets (reps, weight,
  time) or sessions (classes such as boxing or swimming), and see whether
  the numbers grow.

The app is mobile first, works offline, and is installable on the home screen.
It supports system light and dark appearance and English only.

## Fixed Decisions

- **No auth, no backend.** Data lives in the browser (IndexedDB) on the
  device. The app never waits for the network to show data.
- **Backup is a file.** Versioned JSON export, and import as a full restore
  that replaces all data. The app shows the date of the last export.
- **Name and origin.** The app is called Fit and is served at
  `https://fit.buhogeji.me/`. Browser data belongs to one origin (domain), so
  moving to another one later needs an export and import.
- **Supabase is removed** from the app. It can come back later as an optional
  sync layer (see Optional Sync), but the local database stays the source of truth.
- **Design:** Performance Journal with grouped surfaces, numeric hierarchy,
  system type, teal accents and compact controls.
- **Charts are hand-made SVG.** No chart library.
- **Fresh start.** The old public challenge app (challenge runs, days,
  Supabase tables, Radix sheets, confetti) is removed. The installed journal upgrades in place.

## Chart Rules

The main trend charts use dates on the x axis. Weight uses a trailing
seven-calendar-day mean on observation dates. Progress shows the recorded
value at each selected date. Gaps in food logging carry no assumed values.
The rules below also cover the original calendar and advanced charts.

Calendar and advanced history views follow these rules.

- X axis uses real date spacing. Recorded points are joined by straight
  lines; no values are invented between them, and missing days are never
  zeros.
- Raw values stay visible. A derived line never hides the points.
- Axes and units are labelled.
- Tapping a point shows its date and value as text; the same data is
  readable in the list below the chart, so nothing needs dragging.
- Zero records show an empty state, one record shows a single dot, and a
  flat series still gets a readable scale.
- When there is not enough data for a chart or a trend, say so instead of
  drawing a misleading line.
- The goal line never squeezes the data. The month and weeks views keep the
  scale on their own values and draw the goal only when it falls inside that
  range; the all-time view widens the scale to include the goal. The goal
  number is always shown next to the chart.
- Weekly weight is the average of the weigh-ins in a Monday-based calendar
  week, drawn in the middle of the week. The daily weigh-ins of the window
  stay as faint dots behind the weekly line. A week without weigh-ins has no
  point.
- Exercise day totals are bars, not a line. A day without sets is a real
  zero, so it stays an empty slot instead of being bridged by a line. The
  bars start at zero and run from the first logged day to today. A span
  over 60 days shows one bar per Monday-based week, because daily bars would
  be too thin to read or tap.
- Attendance defaults to Monday-based weeks and can also use calendar months.

Pinned exercises in Progress show mini charts. Each row opens the full history.

## Performance Journal

Today starts with the latest measured weight, a 30-day trend and the quick
weigh-in action. Recorded nutrition and the current training week follow.
The Log button keeps the caller's context when opening an entry form.

### Weight

- Log weight with date (default today, can backdate), value in kg and an
  optional note.
- One entry per local date. Saving a date that already has an entry replaces
  it, and the form says so.
- Decimal input accepts both `83.4` and `83,4`.
- Edit and delete an entry. Delete can be undone.
- Progress defaults to a 30-day weight trend. The 7, 30 and 90 day ranges end on the selected local day. Seven-day means include observations before the visible start. Calendar history opens the Month view: month chart with dated points, previous / next month, and a
  month summary (count, average, range), plus first/latest recorded weight,
  their dates and change. No value is invented for an unrecorded month start.
- Weeks view: weekly averages in 12-week windows, counted back from the
  current week, with previous / next window; the window's date span is its
  title and the chart labels the average line and the weigh-in dots. A list of
  weeks shows each week's first and last weigh-in, the change between them
  with its direction, and its number of weigh-ins ("so far" for the current
  week). A week with one weigh-in shows only that value.
- Each week row opens its daily chart, first/last/change summary and all its
  weigh-ins. Previous/next controls browse adjacent weeks, including empty
  ones. Back to weeks restores the overview window and position.
- All-time view: the whole history on one chart.
- Journal under Month and All: the three latest entries by default, with
  Show all / Show fewer. Each row has its change from the previous entry and
  note. A selected chart entry can be edited even when its row is hidden.
- Overall numbers above the range controls: latest weight with its date,
  change since the first entry, and distance to the goal when set. These
  always cover the full history.
- Optional goal weight, shown as a labelled line on the chart.

### Train and Progress

In a workout, the numbered row action opens notes and removal. Completed
exercise blocks can collapse without changing their saved rows. The
previous column uses the corresponding set from the last workout.

Train opens a continuous history of recorded weeks. Show older weeks
extends the list, skipping empty gaps. The Week tab and dated links
retain the calendar chart and horizontal gestures. Log set lives in
Exercises and in each exercise's details.

Exercise stars pin individual shortcuts. Assign groups keeps the explicit
selection across filters and names hidden selections. If any selected record
has changed or been archived, the entire group change is rejected.

Progress opens pinned exercises with the latest day and all-time best.
Mini charts use up to 12 recent daily results or recorded weeks for visits.
Browse all keeps filters and detail links. Weight and exercise ranges page
by their own length. The date control sets the end independently of the
latest result. Drag or use arrows, Home and End to inspect observations.

A nonempty training counts once, even with repeated exercises. Multiple trainings can share a date.
The set picker offers the active workout first on its date. Saved sessions show
their names or exercises and recorded details. A set reads `70 kg × 8`, while
a total at the same load reads `70 kg · 24 reps`.
Quick activities default to a separate training. Choose an existing training
to attach entries. Session attendance can include a duration. Hold times,
activity durations and optional overall training time are independent.

Filter Exercises by name or group. Pin frequent exercises and archive unused
ones while retaining their history. The first recorded set locks the metric.
During a workout the draft keeps partially entered numbers, exercise order
and completion flags across a restart. Finish includes only confirmed rows.
History still supports adding, editing, moving, repeating and undo.

Progress shows the heaviest daily set across loads, highest reps, longest
hold or weekly/monthly attendance. The latest result and all-time record
use the full history. Advanced filters keep exact-load comparisons, day
totals and best sets available. Weighted volume uses kg × reps.

### Food and comparisons

Use a meal plus to choose a portion. In the picker the name opens its
editor and the plus saves the shown default when the meal is known.
Keep the open list in its original order, including across search and portion review. The next open reflects updated usage. A recent entry never replaces the usual serving. Undo checks the saved
values before removing a new entry.

The picker suggests up to three foods used twice or more for the selected meal.
It breaks ties by recent use, name and ID. Remaining favorites and used
foods follow. Unused foods appear under Other foods.

An empty meal can repeat the same section from the previous local date.
The review starts with the recorded portions. Edits and additions remain
local until the whole copy saves into an empty destination. Undo checks
all members. Custom sections match by their exact stored key.

Food opens the journal or a searchable Library. Favorites lead each sort.
Usage counts surviving journal entries and counts each identified template
application once. Archiving keeps historical entries intact.

Products use labels per 100 g or 100 ml. Dishes use known nutrition or
ingredient totals divided by measured cooked yield. A saved meal provides
individually adjustable portions. Piece counts keep their original conversion.
One Edit form covers details, portions and nutrition. Changing a name,
brand or default quantity leaves the journal untouched. Review changes
shows linked dates, portions and skipped entries before saving. Save as
new dish creates a separate recipe for future meals. Undo is available
from the source history while the affected records still match. Duplicate
creates a separate definition without journal entries. Blank nutrients are
unknown. A protein goal is optional.

Progress displays label calories separately from 4/4/9 macro energy shares.
The overview compares weeks, months or two adjacent 28-day periods.
Partial weeks match weekdays. Partial months use the same day numbers
within the shorter month. Each measure shows its own unit and coverage.
Each food average uses days with known totals.
Missing values stay visible as gaps.

### Round timer

Train offers named presets, preparation, work and rest, pause, resume, reset
and optional activity logging. Pause exposes Reset. End session asks before
leaving. Logged time excludes preparation. The last round has no trailing
rest. Foreground return recomputes the phase from elapsed time. Background
sound, vibration and screen lock behavior depend on the device.

Test bell previews the opening strike. Work starts with one bell and ends
with two at rest or completion. With no rest, a single strike marks the
next round. Two short knocks mark the last 10 seconds of rounds longer
than 10 seconds. Preparation, work, final seconds, rest, pause and completion
each have a labeled background. The visual timer works with sound off.

### Data and App

- IndexedDB through Dexie with a versioned schema. Every record has a stable
  key. Journal timestamps and local calendar dates survive upgrades and restore.
- Saving means the local write succeeded. Errors are shown, never swallowed.
- Export all data, settings included, to a versioned JSON file.
- Import is a full restore. It first validates the whole file (schema
  version, every record, duplicate ids, one weight per date, exercise
  references), shows a preview with counts, and offers to export the current
  data. After confirmation it replaces everything in one transaction. A
  failed import changes nothing.
- Ask for persistent storage (`navigator.storage.persist()`) and show the
  result in Settings.
- Settings: goal weight, export / import, last export date, storage status,
  delete all data.
- Clear states for empty data, a single record, and a storage error.
- Bottom tabs switch sections; swipes and arrows page periods inside the active
  section. Short tab, sheet, disclosure and save feedback respects reduced
  motion and never delays a write or navigation.
- PWA: web manifest, icons, and an offline app shell with bundled fonts, so a
  reload works offline after the first visit.
- Tests: Vitest for domain logic (stats, chart scales, import validation,
  date handling) and React Testing Library for the main flows, with an
  in-memory IndexedDB.

## Future insights

- Personal records list and streaks.
- Reorder exercises; exercise notes.
- Export reminder when the last export is old.
- CSV export.

## Optional Sync

Only if multi-device use or automatic backup becomes necessary. It needs a
one-owner sign-in, so it is a separate decision.

- Single owner sign-in (for example Supabase Auth) with row-level security.
- Local database stays the source of truth; sync runs in the background.
- Writes go to a local outbox in the same transaction as the record, with
  stable operation ids and retries.
- Server writes check the expected row revision and return a new one.
  Same-row conflicts are shown to the user, not silently overwritten.
- Full pull of the owner's data (it is small), including tombstones.
- Sync starts on launch, on focus, on reconnect and after local writes.
  An expired session pauses sync and never hides local data.

## Later Ideas

Not planned yet. Collected so they are not lost.

- Projected goal date (needs a defined trend model first).
- Workout routines or templates.
- Rest timer between sets.
- Distance metric (running, walking).
- Estimated one-rep max for weighted exercises.
- Activity calendar heatmap.
- Body measurements (waist, chest, and so on).
- Pounds as a unit.
- Reminders and notifications.
- Import from Apple Health or other trackers.

## Out of Scope

- Multiple users, social features, sharing.
- Additional languages.
- A server or API of our own.

## Nutrition tracking

A logged automatic day counts as full after local midnight. All logged
also includes Incomplete and In progress dates. Both filters exclude
Not tracking dates from averages and protein goals. Recorded totals and
macro shares include food on those dates. A missing label excludes only
that nutrient from its mean and goal count. Known subtotals stay visible
as partial values. Zero counts.

Coverage divides full days by completed calendar days. Show Limited data
below half, before rounding. Today stays outside both counts. Use the
same rule for each comparison window in Weekly overview.

Breaks include both endpoints. A day edit inside a break applies only to
that date. Review the combined dates before merging breaks. Resume today
keeps past dates paused and removes the remaining part of this break.

## Progress ranges

Nutrition starts at one week, Weight at one month and Exercises at three
months. Each remembers its last selection on the device. A range in a
link overrides the saved value for that view. Both nutrition charts share
the day cursor and filter. Stripes identify partial days in both modes.
A pause marker stays visible in both filters. All logged also shows a
paused day's recorded bar when the amount is known.
