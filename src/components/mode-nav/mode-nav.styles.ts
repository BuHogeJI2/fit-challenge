import clsx from "clsx";

export const modeNavClasses = {
  nav: clsx(
    "fixed inset-x-0 bottom-0 z-30 mx-auto grid max-w-lg grid-flow-col auto-cols-fr items-end border-t border-rule bg-ground-raised pl-[max(.5rem,env(safe-area-inset-left))] pr-[max(.5rem,env(safe-area-inset-right))] pb-[calc(.5rem+env(safe-area-inset-bottom))] pt-1.5",
  ),
  link: clsx(
    "flex min-h-14 flex-col items-center justify-end gap-1 rounded-lg pb-1 whitespace-nowrap text-[min(0.75rem,3.8vw)] font-medium text-muted aria-[current=page]:font-bold aria-[current=page]:text-accent",
  ),
  action: clsx(
    "flex min-h-14 cursor-pointer flex-col items-center justify-end gap-0.5 pb-1 text-[min(0.75rem,3.8vw)] font-semibold",
  ),
  plus: clsx("grid size-11 place-items-center rounded-[0.875rem] bg-primary text-on-primary"),
  icon: clsx("size-6 fill-none stroke-current"),
};
