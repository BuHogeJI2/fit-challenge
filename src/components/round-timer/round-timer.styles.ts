import clsx from "clsx";

export const roundTimerClasses = {
  stack: clsx("flex flex-col gap-3"),
  heading: clsx("text-[1.875rem] font-bold leading-tight tracking-tight"),
  title: clsx("text-base font-semibold"),
  back: clsx("flex min-h-11 items-center gap-1 text-sm text-muted"),
  face: clsx("flex flex-col items-center gap-2 rounded-2xl bg-primary py-6 text-on-primary"),
  run: clsx(
    "fixed inset-0 z-50 flex min-h-dvh flex-col items-stretch [justify-content:safe_center] gap-4 overflow-auto bg-ground px-6 py-[max(1.25rem,env(safe-area-inset-top))] text-center text-ink",
  ),
  kicker: clsx("text-sm font-bold uppercase tracking-[0.12em]"),
  clock: clsx("text-[clamp(3rem,15vw,5rem)] font-bold leading-none tracking-tight tabular-nums"),
  timer: clsx("text-[min(22vw,25dvh,12rem)] font-black leading-none tracking-tight text-accent tabular-nums"),
  phase: clsx("text-2xl font-bold"),
  tiles: clsx("grid grid-cols-[repeat(auto-fit,minmax(min(100%,5.5rem),1fr))] gap-2"),
  tile: clsx(
    "flex min-w-0 flex-col items-center justify-between gap-1 rounded-xl border border-rule bg-ground-raised py-2 text-sm text-muted",
  ),
  value: clsx(
    "min-h-11 max-w-full rounded-lg px-1 text-center text-[1.375rem] font-bold text-ink tabular-nums",
  ),
  pair: clsx("grid w-full grid-cols-2"),
  tap: clsx("min-h-11 rounded-lg text-xl font-bold text-accent hover:bg-ground-sunken"),
  row: clsx("flex flex-wrap items-center justify-between gap-2 px-1 text-sm"),
  picks: clsx("flex flex-wrap gap-2"),
  panel: clsx("flex flex-col gap-3 rounded-2xl border border-rule bg-ground-raised p-3"),
  check: clsx("flex min-h-11 items-center gap-2 text-sm"),
  hint: clsx("text-xs text-muted"),
  error: clsx("text-sm text-danger"),
};
