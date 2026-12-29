import clsx from "clsx";

const screen = clsx("motion-screen flex flex-col gap-3 pt-1");

const visuallyHidden = clsx("sr-only");

const period = clsx("mt-2 flex items-center justify-between gap-3");
const periodTitle = clsx("m-0 text-xl leading-tight font-bold tracking-tight text-balance");
const arrows = clsx("flex shrink-0 gap-1");
const arrow = clsx(
  "size-11 rounded-full text-2xl hover:bg-ground-sunken disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-ink",
);

const weekSummary = clsx("mt-1 flex flex-wrap items-center justify-between gap-3");
const summaryText = clsx("flex min-w-0 flex-col gap-0.5");
const summaryLine = clsx("m-0 text-sm text-ink-soft");
const summaryCount = clsx("font-medium text-ink");
const sessions = clsx("m-0 text-[0.8125rem] text-muted");
const chart = clsx("mt-3 rounded-xl border border-rule bg-ground-raised p-3");

const trainingList = clsx("motion-reveal m-0 mt-4 list-none p-0");
const trainingItemFirst = clsx("mt-4 rounded-t-2xl border border-rule bg-ground-raised px-3 py-2");
const trainingItem = clsx("border-x border-b border-rule bg-ground-raised px-3 py-2 last:rounded-b-2xl");
const day = clsx("m-0 mb-2 text-[0.8125rem] font-medium text-muted");
const trainingLinkBase = clsx(
  "flex min-h-11 items-center justify-between gap-3 no-underline focus-visible:outline-2 focus-visible:outline-ink",
);
const trainingLink = clsx(trainingLinkBase, "text-ink");
const trainingLinkEmpty = clsx(trainingLinkBase, "text-muted");
const trainingName = clsx("min-w-0 text-base font-semibold [overflow-wrap:anywhere]");
const chevron = clsx("text-lg text-muted");
const trainingNote = clsx("m-0 mb-2 text-sm whitespace-pre-wrap text-ink-soft");
const groupSummary = clsx("m-0 flex list-none flex-col gap-1.5 p-0");
const summaryRow = clsx("flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm");
const metric = clsx("text-muted");
const noEntries = clsx("m-0 text-sm text-muted");
const empty = clsx("my-8 text-sm text-muted");

const libraryHead = clsx("mt-2 flex items-center justify-between gap-3");
const libraryCount = clsx("m-0 text-sm text-muted");
const list = clsx("m-0 mt-3 flex list-none flex-col rounded-2xl border border-rule bg-ground-raised px-3");
const row = clsx(
  "grid min-h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2 border-b border-rule no-underline",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
);
const rowText = clsx("flex min-w-0 flex-col gap-1");
const name = clsx("min-w-0 text-base font-semibold text-ink [overflow-wrap:anywhere]");
const last = clsx("text-sm text-muted");

const archived = clsx("motion-disclosure mt-5 text-sm");
const archivedSummary = clsx(
  "flex min-h-11 cursor-pointer items-center text-muted hover:text-ink",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
);
const archivedList = clsx("m-0 flex list-none flex-col p-0");
const archivedLink = clsx("flex min-h-11 items-center text-base text-ink-soft no-underline hover:text-ink");

const breakdown = clsx(
  "flex min-h-11 cursor-pointer items-center text-sm text-muted after:ml-2 after:content-['▾'] group-open:after:rotate-180",
);

export const exercisesScreenClasses = {
  overview: clsx("flex min-h-11 items-center justify-center text-sm font-semibold text-accent"),
  pinTrend: clsx(
    "grid min-h-24 grid-cols-[minmax(0,1fr)_33%_auto] items-center gap-3 rounded-2xl border border-rule bg-ground-raised p-3 text-accent",
  ),
  latest: clsx("text-xl font-bold tracking-tight"),
  manageLink: clsx("flex min-h-11 items-center text-sm font-semibold text-accent"),
  bulk: clsx("flex flex-col gap-2 rounded-xl border border-rule bg-ground-raised p-3"),
  select: clsx("min-h-11 rounded-xl border border-rule-strong px-2"),
  pin: clsx("size-11 shrink-0 text-xl text-accent"),
  manage: clsx("flex items-center gap-1 border-b border-rule [&_a]:min-w-0 [&_a]:flex-1 [&_a]:border-none"),
  history: clsx("rounded-2xl bg-ground-raised border border-rule px-3 [&_li:last-child_a]:border-0"),
  actions: clsx(
    "grid grid-cols-[repeat(auto-fit,minmax(min(100%,5.5rem),1fr))] gap-1.5 [&>button]:px-1 [&>button]:text-sm",
  ),
  screen,
  visuallyHidden,
  period,
  periodTitle,
  arrows,
  arrow,
  weekSummary,
  summaryText,
  summaryLine,
  summaryCount,
  sessions,
  chart,
  trainingList,
  trainingItemFirst,
  trainingItem,
  day,
  trainingLink,
  trainingLinkEmpty,
  trainingName,
  chevron,
  trainingNote,
  groupSummary,
  summaryRow,
  metric,
  noEntries,
  empty,
  libraryHead,
  libraryCount,
  list,
  row,
  rowText,
  name,
  last,
  archived,
  archivedSummary,
  archivedList,
  archivedLink,
  breakdown,
  disclosure: clsx("group"),
};
