import clsx from "clsx";

export const journalShellClasses = {
  overview: clsx("flex min-h-11 items-center justify-end text-sm font-semibold text-accent"),
  tabs: clsx("mt-3 flex gap-1.5"),
  tab: clsx(
    "flex min-h-11 flex-1 items-center justify-center rounded-xl border border-rule bg-ground-raised text-sm font-medium aria-[current=page]:border-tint aria-[current=page]:bg-tint aria-[current=page]:font-semibold aria-[current=page]:text-accent",
  ),
  header: clsx("px-4 pt-[max(0.375rem,env(safe-area-inset-top))]"),
  row: clsx("flex flex-wrap items-center justify-between"),
  brand: clsx("inline-flex min-h-11 items-center text-[1.625rem] font-black tracking-tighter text-primary"),
  dot: clsx("text-accent"),
  gear: clsx("grid size-11 place-items-center rounded-full text-ink-soft hover:bg-ground-sunken"),
  icon: clsx("size-6 fill-none stroke-current [stroke-width:1.75]"),
  titles: clsx("mb-3"),
  title: clsx("text-[1.625rem] font-bold leading-tight tracking-tight"),
  date: clsx("text-sm text-muted"),
};
