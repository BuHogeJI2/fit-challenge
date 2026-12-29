import clsx from "clsx";

export const todayClasses = {
  stack: clsx("flex flex-col gap-3 pt-1"),
  buttons: clsx("grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] gap-2"),
  plot: clsx("flex flex-col gap-1 text-accent"),
  hero: clsx("relative flex flex-col gap-2 rounded-2xl bg-tint px-4 pt-3 text-ink"),
  row: clsx("flex flex-wrap items-center justify-between gap-2"),
  context: clsx("text-[0.8125rem] opacity-90"),
  number: clsx("text-4xl font-bold leading-tight tracking-tight"),
  unit: clsx("text-lg font-medium"),
  shortcut: clsx("relative z-10 min-h-11 rounded-xl bg-primary px-2.5 text-sm font-bold text-on-primary"),
  change: clsx("text-xs font-medium tabular-nums"),
  trend: clsx(
    "flex min-h-8 items-start justify-between text-xs after:absolute after:inset-0 after:rounded-2xl focus-visible:after:outline-2",
  ),
  panel: clsx("rounded-2xl border border-rule bg-ground-raised px-4 py-3 text-sm"),
  heading: clsx("text-base font-bold"),
  week: clsx("mt-2 grid grid-cols-7 gap-1"),
  day: clsx("flex min-w-0 flex-col items-center gap-1 text-xs text-muted"),
  idle: clsx(
    "grid aspect-square w-full max-w-11 place-items-center rounded-lg bg-ground text-sm font-semibold text-ink",
  ),
  active: clsx(
    "grid aspect-square w-full max-w-11 place-items-center rounded-lg bg-tint text-sm font-bold text-accent",
  ),
  today: clsx(
    "grid aspect-square w-full max-w-11 place-items-center rounded-lg bg-primary text-sm font-bold text-on-primary",
  ),
  meta: clsx("mt-1 text-xs text-muted"),
};
