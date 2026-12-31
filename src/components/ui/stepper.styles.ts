import clsx from "clsx";

export const stepperClasses = {
  row: clsx("flex w-full min-w-0 flex-wrap items-center justify-between gap-2"),
  hidden: clsx("sr-only"),
  compact: clsx("min-h-11 w-14 min-w-0 text-right font-semibold tabular-nums"),
  label: clsx("text-sm font-medium"),
  control: clsx("ml-auto flex max-w-full items-center rounded-xl border border-rule bg-ground-raised"),
  step: clsx(
    "min-h-11 w-11 shrink-0 cursor-pointer rounded-xl text-xl text-accent enabled:hover:bg-ground-sunken disabled:text-muted",
  ),
  input: clsx("min-h-11 min-w-0 w-20 text-right font-semibold tabular-nums"),
  unit: clsx("pl-1 text-xs text-muted"),
  hint: clsx("basis-full text-sm text-muted"),
  error: clsx("basis-full text-sm text-danger"),
};
