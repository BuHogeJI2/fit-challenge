import clsx from "clsx";

const dialog = clsx(
  "m-0 mt-auto mb-[var(--sheet-bottom,0px)] max-h-[min(92dvh,calc(var(--sheet-height,100dvh)-env(safe-area-inset-top)))] w-full max-w-none bg-transparent p-0 text-ink",
  "sm:mx-auto sm:max-w-lg",
  "backdrop:bg-overlay",
);

const panel = clsx(
  "flex flex-col gap-5 rounded-t-2xl bg-ground-raised pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]",
);

const header = clsx("flex items-center justify-between gap-4");

const title = clsx("text-lg font-bold wrap-anywhere");

const close = clsx(
  "min-h-11 min-w-11 cursor-pointer rounded-sm text-sm text-muted hover:text-ink",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
);

export const sheetClasses = {
  dialog,
  panel,
  header,
  title,
  close,
};
