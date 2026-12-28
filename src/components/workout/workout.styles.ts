import clsx from "clsx";

export const workoutClasses = {
  stack: clsx("flex min-w-0 flex-col gap-3"),
  toolbar: clsx(
    "sticky top-0 z-10 flex min-h-16 flex-wrap items-center justify-between gap-2 bg-ground py-2",
  ),
  heading: clsx("text-[1.75rem] font-bold tracking-tight"),
  panel: clsx("flex min-w-0 flex-col rounded-2xl border border-rule bg-ground-raised px-3 py-2"),
  title: clsx("min-w-0 flex-1 text-lg font-bold"),
  row: clsx("flex items-center justify-between gap-2"),
  meta: clsx("grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-3"),
  secondary: clsx("text-xs text-muted"),
  error: clsx("text-sm text-danger"),
  item: clsx("flex min-h-12 items-center justify-between gap-2 border-b border-rule text-left font-semibold"),
  entry: clsx("flex flex-col gap-2 border-t border-rule py-2"),
  values: clsx("flex flex-wrap items-center gap-1"),
  adjust: clsx("flex w-full flex-wrap justify-evenly"),
  tap: clsx("min-h-11 min-w-11 rounded-lg text-xl font-semibold text-accent"),
  cell: clsx(
    "flex min-h-11 min-w-14 flex-1 flex-col items-center rounded-lg border border-rule bg-ground px-1 text-xs text-muted",
  ),
  input: clsx("min-h-9 w-full min-w-0 text-center text-base font-semibold text-ink"),
  remove: clsx("size-11 text-sm text-muted"),
  done: clsx(
    "min-h-11 min-w-12 rounded-lg border border-rule bg-ground px-2 text-sm aria-pressed:bg-accent aria-pressed:text-ground-raised",
  ),
};
