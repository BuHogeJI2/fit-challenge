import clsx from "clsx";
import type { TButtonSize, TButtonVariant } from "./button.types";

const base = clsx(
  "motion-press inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl font-medium transition-colors",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
  "disabled:cursor-not-allowed disabled:bg-ground-sunken disabled:text-disabled",
);

const sizeClasses: Record<TButtonSize, string> = {
  md: "min-h-12 px-4 text-[0.9375rem]",
  sm: "min-h-11 px-4 text-sm",
};

const variantClasses: Record<TButtonVariant, string> = {
  filled: "bg-primary text-on-primary hover:opacity-90",
  outline: "border border-rule-strong bg-transparent text-ink hover:bg-ground-sunken",
  soft: "bg-ground-sunken text-ink hover:bg-rule",
  quiet: "min-h-11 min-w-11 bg-transparent px-0 text-muted hover:text-ink",
};

export const getButtonClassName = (variant: TButtonVariant, size: TButtonSize) =>
  clsx(base, variant === "quiet" ? null : sizeClasses[size], variantClasses[variant]);
