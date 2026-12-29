import clsx from "clsx";

export const trendClasses = {
  nav: clsx("flex items-center justify-center gap-1 text-sm"),
  date: clsx("flex-1 border-transparent bg-transparent text-center text-sm font-medium"),
  arrow: clsx("size-11 shrink-0 rounded-xl bg-ground-sunken text-xl disabled:opacity-30"),
  guide: clsx("stroke-accent/50 [stroke-dasharray:3_3]"),
  plot: clsx("block w-full [touch-action:pan-y_pinch-zoom] rounded-lg text-muted"),
  mini: clsx("block w-full text-current"),
  line: clsx("fill-none stroke-accent [stroke-linejoin:round]"),
  miniLine: clsx("fill-none stroke-current [vector-effect:non-scaling-stroke] [stroke-width:1.6]"),
  dot: clsx("fill-muted/60"),
  selected: clsx("fill-accent stroke-ground-raised"),
  goal: clsx("stroke-muted [stroke-dasharray:4_4]"),
  grid: clsx("stroke-rule"),
  text: clsx("fill-current text-[11px]"),
  readout: clsx("flex min-h-11 flex-wrap items-center justify-between gap-1 text-left text-xs text-muted"),
  range: clsx("grid grid-cols-4 gap-1 rounded-xl bg-ground-sunken p-1"),
  choice: clsx(
    "min-h-11 cursor-pointer rounded-lg text-sm font-medium aria-pressed:bg-tint aria-pressed:text-accent",
  ),
};
