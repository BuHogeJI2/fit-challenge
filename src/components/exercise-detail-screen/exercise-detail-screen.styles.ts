import clsx from "clsx";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

const screen = clsx("motion-screen flex flex-col pt-2");

const topRow = clsx("-ml-2 flex items-center justify-between");

const backLink = clsx(
  "flex min-h-11 items-center gap-1 rounded-sm px-2 text-sm text-ink no-underline hover:text-black",
  focus,
);

const backIcon = clsx("size-4 fill-none stroke-ink [stroke-width:1.4]");

const title = clsx("m-0 mt-2 text-[1.75rem] leading-tight font-bold tracking-tight");

const subline = clsx("m-0 mt-1 text-sm text-muted");

const sentence = clsx("m-0 mt-1 text-sm text-ink-soft");

const notice = clsx("mt-5 flex items-center justify-between gap-4 border-y border-rule py-3");

const noticeText = clsx("m-0 text-sm text-ink-soft");

const views = clsx("mt-5 flex flex-wrap gap-2");

const loads = clsx("mt-3 flex flex-wrap gap-2");

const optionBase = clsx("min-h-11 cursor-pointer rounded-full px-4 text-sm", focus);

const option = clsx(optionBase, "border border-rule-strong hover:border-ink");

const optionActive = clsx(optionBase, "border border-ink bg-ink text-ground");

const chart = clsx("mt-6 flex flex-col gap-2");

const readout = clsx("m-0 min-h-5 text-sm font-medium");

const empty = clsx("my-10 text-center text-sm text-muted");

const days = clsx("m-0 mt-4 flex list-none flex-col p-0");

const day = clsx("flex flex-col gap-2.5 border-t border-rule py-4 first:border-t-0");

const dayHead = clsx("flex items-baseline justify-between gap-4");

const dayTitle = clsx("m-0 text-lg font-normal");

const daySummary = clsx("text-sm text-muted");

const chips = clsx("flex flex-wrap gap-2");

const chipBase = clsx("min-h-11 min-w-13 cursor-pointer rounded-full px-3 text-[0.9375rem]", focus);

const chip = clsx(chipBase, "border border-rule-strong hover:border-ink");

const chipBest = clsx(chipBase, "border-[1.5px] border-ink font-semibold");

const repeatChip = clsx(
  chipBase,
  "flex items-center justify-center border border-dashed border-rule-strong hover:border-ink",
);

const repeatIcon = clsx("size-4 fill-none stroke-ink [stroke-linecap:round] [stroke-width:1.4]");

const actions = clsx(
  "sticky bottom-[calc(var(--nav-height)+0.5rem)] -mx-4 mt-6 grid grid-cols-2 gap-3 bg-ground px-4 pt-3",
  "pb-[max(1.75rem,env(safe-area-inset-bottom))]",
);

export const exerciseDetailScreenClasses = {
  screen,
  topRow,
  backLink,
  backIcon,
  title,
  subline,
  sentence,
  notice,
  noticeText,
  views,
  loads,
  option,
  optionActive,
  chart,
  readout,
  empty,
  days,
  day,
  dayHead,
  dayTitle,
  daySummary,
  chips,
  chip,
  chipBest,
  repeatChip,
  repeatIcon,
  actions,
};
