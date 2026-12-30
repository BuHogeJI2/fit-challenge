import clsx from "clsx";

export const loadingClasses = {
  container: clsx("flex flex-col gap-3"),
  label: clsx("sr-only"),
  bar: clsx("h-11 rounded-xl bg-ground-sunken"),
  compact: clsx("h-24 rounded-2xl bg-ground-raised"),
  panel: clsx("h-52 rounded-2xl bg-ground-raised"),
};
