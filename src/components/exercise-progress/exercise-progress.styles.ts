import clsx from "clsx";

export const exerciseProgressClasses = {
  panel: clsx("mt-2 flex flex-col gap-1 [&_output]:min-h-6 rounded-2xl border border-rule bg-ground-raised p-3 text-sm"),
  row: clsx("flex flex-wrap items-center justify-between gap-2 text-xs text-ink-soft"),
  label: clsx("text-xs text-muted"),
  latest: clsx("text-2xl font-bold text-ink"),
  best: clsx("block text-lg font-bold text-accent"),
  choice: clsx("min-h-11 rounded-xl border border-rule bg-ground-raised px-2 text-sm"),
  detail: clsx("block text-xs font-normal text-muted"),
  training: clsx("flex justify-between gap-2 wrap-anywhere py-2 min-h-11 items-center border-t border-rule font-semibold text-accent"),
};
