import clsx from "clsx";

export const exerciseFiltersClasses = {
  bar: clsx("grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] items-end gap-2"),
  group: clsx("flex min-w-0 flex-col gap-1.5 text-sm text-muted"),
  select: clsx("min-h-11 rounded-xl border border-rule-strong bg-ground-raised px-2 text-base text-ink"),
};
