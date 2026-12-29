import clsx from "clsx";
export const libraryClasses = {
  grid: clsx(
    "grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.6rem),1fr))] gap-2 min-[350px]:grid-cols-[repeat(2,minmax(0,1fr))]",
  ),
  tile: clsx("relative flex rounded-2xl bg-ground-raised border border-rule"),
  button: clsx("flex w-full min-w-0 flex-col gap-2 px-3 pb-3 text-left rounded-2xl"),
  type: clsx("flex min-h-11 items-center gap-1 pr-7 text-xs text-muted"),
  star: clsx("absolute top-0 right-0 size-11 text-xl text-accent"),
  name: clsx("line-clamp-2 min-h-11 text-[1.0625rem] font-semibold leading-[1.3] wrap-anywhere"),
  metrics: clsx("mt-auto flex w-full flex-wrap justify-between gap-1 text-[.8125rem] text-muted"),
  energy: clsx("text-base leading-5 text-ink font-bold"),
  protein: clsx("text-sm text-accent"),
  sort: clsx("min-h-11 bg-transparent text-sm font-semibold text-accent"),
  filters: clsx("[&_button]:text-xs [&_button]:px-0 [&_button]:wrap-anywhere"),
  icon: clsx("size-4 fill-none stroke-current"),
};
