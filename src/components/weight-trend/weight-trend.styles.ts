import clsx from "clsx";

export const weightTrendClasses = {
  stack: clsx("flex flex-col gap-3"),
  panel: clsx("flex min-w-0 flex-col gap-2 rounded-2xl border border-rule bg-ground-raised p-3.5"),
  row: clsx("flex flex-wrap items-center justify-between gap-2"),
  small: clsx("text-xs text-muted"),
  unit: clsx("text-base font-medium"),
  value: clsx("text-[2rem] leading-tight font-bold tracking-tight"),
  change: clsx("text-sm font-semibold text-accent"),
  metrics: clsx("grid grid-cols-2 gap-3 rounded-2xl border border-rule bg-ground-raised px-4 py-3"),
  stat: clsx("text-xl font-bold"),
  control: clsx("min-h-11 max-w-full rounded-lg border border-rule px-2 text-sm text-ink"),
  entry: clsx(
    "flex min-h-14 w-full flex-wrap items-center justify-between gap-3 border-b border-rule py-2 text-left text-sm last:border-none",
  ),
  note: clsx("block max-w-48 text-xs text-muted [overflow-wrap:anywhere]"),
  heading: clsx("mb-2 mt-1 text-base font-bold"),
  list: clsx("rounded-2xl border border-rule bg-ground-raised px-3"),
};
