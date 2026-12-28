import clsx from "clsx";

export const trendClasses = {
  plot: clsx("block w-full [touch-action:pan-y_pinch-zoom] rounded-lg text-muted"),
  mini: clsx("min-w-20 flex-1 max-w-36 self-end text-on-primary"),
  line: clsx("fill-none stroke-accent [stroke-linejoin:round]"),
  miniLine: clsx("fill-none stroke-current"),
  dot: clsx("fill-muted/60"),
  selected: clsx("fill-accent stroke-ground-raised"),
  goal: clsx("stroke-muted [stroke-dasharray:4_4]"),
  grid: clsx("stroke-rule"),
  text: clsx("fill-current text-[11px]"),
  readout: clsx("flex min-h-11 flex-wrap items-center justify-between gap-1 text-left text-xs text-muted"),
  range: clsx("grid grid-cols-4 gap-1.5"),
  choice: clsx(
    "min-h-11 cursor-pointer rounded-lg border border-rule text-sm font-medium aria-pressed:border-tint aria-pressed:bg-tint aria-pressed:text-accent",
  ),
};
