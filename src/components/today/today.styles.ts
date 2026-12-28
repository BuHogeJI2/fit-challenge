import clsx from "clsx";

export const todayClasses = {
  stack: clsx("flex flex-col gap-3 pt-1"),
  hero: clsx("flex flex-col gap-2 rounded-2xl bg-primary px-4 pt-4 text-on-primary"),
  row: clsx("flex flex-wrap items-center justify-between gap-2"),
  context: clsx("text-[0.8125rem] opacity-90"),
  number: clsx("text-4xl font-bold leading-tight tracking-tight"),
  unit: clsx("text-lg font-medium"),
  shortcut: clsx("min-h-11 rounded-xl bg-on-primary px-2.5 text-sm font-bold text-primary"),
  change: clsx("text-xs font-medium tabular-nums"),
  trend: clsx("flex min-h-11 items-center justify-end border-t border-current/20 text-sm font-semibold"),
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
