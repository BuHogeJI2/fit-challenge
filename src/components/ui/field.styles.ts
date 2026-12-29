import clsx from "clsx";

const wrapper = clsx("flex flex-col gap-1.5");

const label = clsx("text-sm text-muted");

const input = clsx(
  "min-h-11 w-full rounded-xl border border-rule-strong bg-ground-raised px-3 text-base",
  "placeholder:text-muted/70",
  "focus:border-ink focus:outline-none",
  "aria-invalid:border-ink",
);

const hint = clsx("text-sm text-muted");

const error = clsx("text-sm font-medium text-danger");

export const fieldClasses = {
  date: clsx(
    "relative inline-flex min-h-11 items-center justify-center rounded-xl border border-rule-strong bg-ground-raised px-2 text-base focus-within:outline-2 focus-within:outline-accent",
  ),
  native: clsx(
    "absolute inset-0 size-full cursor-pointer opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:size-full",
  ),
  wrapper,
  label,
  input,
  hint,
  error,
};
