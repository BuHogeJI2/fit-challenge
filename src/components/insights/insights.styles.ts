import clsx from "clsx";

export const insightsClasses = {
  nutrition: clsx("flex flex-col gap-2"),
  nutrient: clsx("flex flex-col gap-1 border border-rule bg-ground-raised rounded-2xl px-3 py-2 text-sm"),
  review: clsx(
    "flex flex-col gap-1 p-3 text-sm font-semibold text-accent rounded-xl bg-ground-raised border border-rule",
  ),
  plot: clsx(
    "flex flex-col gap-2 rounded-lg text-sm [touch-action:pan-y_pinch-zoom] focus-visible:outline-2 focus-visible:outline-focus",
  ),
  bars: clsx("block w-full text-accent"),
  energy: clsx("block w-full text-carbs"),
  guide: clsx("stroke-muted/60 [stroke-dasharray:3_3]"),
  goal: clsx("stroke-fat [stroke-dasharray:4_3]"),
  axis: clsx("fill-muted text-[11px]"),
  summary: clsx("cursor-pointer py-3 text-sm font-medium text-accent"),
  selected: clsx("font-semibold text-accent"),
  stack: clsx("flex flex-col gap-3"),
  row: clsx("flex flex-wrap items-center justify-between gap-2"),
  panel: clsx("flex min-w-0 flex-col gap-3 rounded-2xl border border-rule bg-ground-raised p-3.5 text-sm"),
  stat: clsx("text-2xl font-bold"),
  small: clsx("text-xs text-muted"),
  link: clsx("flex min-h-11 items-center gap-2 text-sm font-semibold text-accent"),
  title: clsx("text-base font-semibold"),
  heading: clsx("text-2xl font-bold"),
  measure: clsx("flex flex-wrap items-center justify-between gap-2 border-t border-rule py-2"),
  right: clsx("ml-auto text-right"),
  grid: clsx("grid grid-cols-3 gap-2 [&>button]:px-1"),
  control: clsx("min-h-11 max-w-full rounded-xl border border-rule bg-ground-raised px-2 text-sm"),
};
