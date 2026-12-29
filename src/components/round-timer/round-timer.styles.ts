import clsx from "clsx";

export const roundTimerClasses = {
  stack: clsx("flex flex-col gap-3"),
  heading: clsx("text-[1.875rem] font-bold leading-tight tracking-tight"),
  back: clsx("flex min-h-11 items-center gap-1 text-sm text-muted"),
  face: clsx("flex flex-col items-center gap-1 rounded-2xl bg-timer-face py-4 text-timer-ink"),
  modal: clsx("fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-timer-face text-timer-ink"),
  run: clsx(
    "flex h-full flex-col items-center gap-3 overflow-y-auto bg-timer-face px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] text-center landscape:gap-1 landscape:pt-[max(0.25rem,env(safe-area-inset-top))] landscape:pb-[max(0.25rem,env(safe-area-inset-bottom))]",
  ),
  focus: clsx("my-auto flex w-full max-w-lg flex-col items-center gap-5 py-5 landscape:gap-1 landscape:py-0"),
  progress: clsx("h-2 w-11/12 overflow-hidden rounded-full bg-timer-control/20"),
  remaining: clsx("h-full rounded-full bg-timer-control"),
  controls: clsx("flex w-full max-w-lg flex-col gap-2 landscape:gap-1"),
  action: clsx(
    "min-h-14 landscape:min-h-11 w-full rounded-xl bg-timer-control text-lg font-bold text-timer-face",
  ),
  option: clsx("min-h-11 flex-1 px-2 text-sm font-semibold text-timer-ink"),
  kicker: clsx("text-sm font-bold uppercase tracking-[0.12em] text-timer-control [overflow-wrap:anywhere]"),
  clock: clsx("text-[clamp(3rem,15vw,5rem)] font-bold leading-none tracking-tight tabular-nums"),
  timer: clsx("text-[min(27vw,26dvh,12rem)] font-extrabold leading-none tracking-tight tabular-nums"),
  warning: clsx("text-2xl font-bold text-timer-control"),
  phase: clsx("text-2xl font-bold"),
  tiles: clsx("grid grid-cols-3 gap-1.5"),
  prepare: clsx("grid grid-cols-[minmax(0,1fr)_44px_4.25rem_44px] items-center gap-0 text-sm"),
  inline: clsx(
    "min-h-11 min-w-0 rounded-lg bg-ground-sunken text-center text-base font-semibold tabular-nums",
  ),
  adjust: clsx("min-h-11 rounded-lg bg-ground-sunken text-xl font-bold text-accent"),
  toggle: clsx(
    "relative h-6 w-11 cursor-pointer appearance-none rounded-full bg-muted after:absolute after:top-1 after:left-1 after:size-4 after:rounded-full after:bg-ground-raised checked:bg-accent checked:after:left-6",
  ),
  tile: clsx(
    "flex min-w-0 flex-col items-center justify-between gap-0 rounded-xl border border-rule bg-ground-raised pt-2 text-sm text-muted",
  ),
  value: clsx(
    "min-h-11 max-w-full rounded-lg px-1 text-center text-[1.375rem] font-bold text-ink tabular-nums",
  ),
  pair: clsx("grid w-full grid-cols-2"),
  tap: clsx("min-h-11 rounded-lg text-xl font-bold text-accent hover:bg-ground-sunken"),
  row: clsx("flex flex-wrap items-center justify-between gap-2 px-1 text-sm"),
  picks: clsx(
    "flex min-w-0 flex-1 flex-wrap gap-1 [&>button]:min-w-11 [&>button]:max-w-full [&>button]:flex-auto [&>button]:px-1 [&>button]:[overflow-wrap:anywhere]",
  ),
  panel: clsx("flex flex-col gap-1 rounded-2xl border border-rule bg-ground-raised p-3"),
  check: clsx("flex min-h-11 items-center gap-2 text-sm"),
  hint: clsx("text-xs text-muted"),
  error: clsx("text-sm text-danger"),
};
