import clsx from "clsx";

const screen = clsx("motion-screen flex flex-col gap-3 pt-3");

const title = clsx("m-0 text-[1.75rem] leading-tight font-normal tracking-tight text-balance");

const viewSwitch = clsx("mt-1");

const subline = clsx("m-0 text-sm text-muted");

const stats = clsx("m-0 grid grid-cols-3 gap-4 pb-5");
const overallLabel = clsx("m-0 mb-2 text-xs font-medium text-muted");
const periodStats = clsx("m-0 mt-5 grid grid-cols-3 gap-3");
const stat = clsx("flex flex-col gap-1");

const statLabel = clsx("text-xs text-muted");

const statValue = clsx("m-0 flex flex-col text-base font-medium");

const statNote = clsx("text-xs font-normal text-muted");

const firstUse = clsx("mt-8 flex flex-col gap-6");

const fab = clsx(
  "fixed right-[max(1.5rem,calc((100vw-32rem)/2+1.5rem))] bottom-[calc(var(--nav-height)+0.875rem)] z-10",
  "flex size-12 cursor-pointer items-center justify-center rounded-2xl bg-primary text-on-primary",
  "hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
);

const fabIcon = clsx("size-[22px] fill-none stroke-current [stroke-linecap:round] [stroke-width:1.8]");

export const weightScreenClasses = {
  screen,
  title,
  viewSwitch,
  subline,
  stats,
  overallLabel,
  periodStats,
  stat,
  statLabel,
  statValue,
  statNote,
  firstUse,
  fab,
  fabIcon,
};
