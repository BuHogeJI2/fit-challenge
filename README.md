# Fit

Fit is a mobile-first personal journal for body weight, training and nutrition. All
data stays in the browser on the current device. There is no backend and no
account. It installs to the home screen and works offline.

Because the data lives only in this browser, export a backup file from
Settings now and then. A backup can be restored on another device or
browser.

## Daily use

Today opens the journal with your latest measurement and the last 30 days.
Train contains history, the exercise library, the round timer and one resumable
workout. Pin a session exercise for a named shortcut on Today. It logs
a separate visit and offers Undo. Food shows one local day. Progress opens weight, exercise and
nutrition trends plus weekly and monthly comparisons. Use Log from any tab
for a quick entry. The gear opens appearance, goals and data management.

In Food, tap the plus beside a food to log its usual portion. The picker stays
open and offers Undo. Tap the name to change the portion. An empty meal can
copy yesterday’s entries for review. Adjust the quantities before adding the
group. Undo removes the group together. Switching units keeps the exact amount.

Editing a portion affects one entry. Use Edit source to review a correction
across linked meals. Returning to the portion keeps its draft until Save entry
or Cancel. Change history in the food library shows past corrections and
whether Undo is available.

Each Progress tab remembers its range. In Food, tap the day status to
mark a partial log or pause tracking for one or more days. Today shows
when tracking resumes and lets you return early. You can log meals during
a break. Weight, workouts and the timer remain available.

Full days averages use completed automatic logs. All logged adds today's
log and incomplete days. Both exclude paused days and count only dates
with a known value for each nutrient. Recorded totals include paused
meals. Tracking coverage measures full days across all completed dates.

## Stack

- Vite
- React 19
- TypeScript
- Tailwind CSS v4
- Dexie (IndexedDB)
- wouter
- Embla Carousel
- vite-plugin-pwa
- Vitest + React Testing Library
- Playwright (mobile journal flows and touch navigation)

## Prerequisites

- Node.js 20.19+ or 22.12+
- `pnpm`

## Local Setup

```bash
pnpm install
pnpm dev
```

No environment variables are needed.

## Common Commands

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm test:browser
pnpm build
pnpm preview
```

The service worker runs only in the production build, so use
`pnpm build && pnpm preview` to check offline and update behavior.

## Docs

- `AGENTS.md`
- `docs/roadmap.md`
- `docs/architecture.md`
- `docs/design-style-guide.md`
- `docs/testing.md`
- `STYLE_GUIDE.md`
