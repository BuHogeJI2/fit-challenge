import clsx from "clsx";
export const libraryClasses = {
  library: clsx("@container flex min-w-0 flex-col gap-3"),
  grid: clsx(
    "grid grid-cols-[repeat(auto-fill,minmax(min(100%,max(8.5rem,calc(50%_-_0.375rem))),1fr))] gap-3",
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
  filters: clsx(
    "[&_button]:text-xs [&_button]:px-0 [&_button]:whitespace-nowrap grid-cols-[minmax(2.75rem,0.65fr)_1fr_0.85fr_1.15fr] @max-[17rem]:grid-cols-2 @max-[17rem]:grid-flow-row @max-[17rem]:before:hidden @max-[17rem]:[&_button[aria-pressed=true]]:bg-tint",
  ),
  icon: clsx("size-4 fill-none stroke-current"),
};
