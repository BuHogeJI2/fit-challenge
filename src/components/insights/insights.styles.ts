import clsx from "clsx";

export const insightsClasses = {
  stack: clsx("flex flex-col gap-3"),
  row: clsx("flex flex-wrap items-center justify-between gap-2"),
  panel: clsx("flex min-w-0 flex-col gap-3 rounded-2xl border border-rule bg-ground-raised p-3.5 text-sm"),
  stat: clsx("text-2xl font-bold"),
  small: clsx("text-xs text-muted"),
  link: clsx("flex min-h-11 items-center gap-2 text-sm font-semibold text-accent"),
  title: clsx("text-base font-semibold"),
  heading: clsx("text-2xl font-bold"),
  measure: clsx("flex flex-wrap items-center justify-between gap-2 border-t border-rule py-2"),
  right: clsx("text-right"),
  grid: clsx("grid grid-cols-2 gap-2"),
  control: clsx("min-h-11 max-w-full rounded-xl border border-rule bg-ground-raised px-2 text-sm"),
};
