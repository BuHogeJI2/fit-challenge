import clsx from "clsx";

const screen = clsx("motion-screen flex flex-col pt-2");

const title = clsx("m-0 text-3xl leading-tight font-bold tracking-tight");

const section = clsx(
  "mt-4 flex flex-col items-start gap-3 rounded-2xl border border-rule bg-ground-raised p-4",
);

const heading = clsx("m-0 text-base font-semibold");

const text = clsx("m-0 text-[0.9375rem] text-ink-soft");

const meta = clsx("m-0 text-sm text-muted");

const warning = clsx("m-0 text-[0.9375rem] font-medium");

const goalForm = clsx("flex w-full flex-col gap-3 [&_input]:w-14");

const buttons = clsx("flex w-full flex-col gap-2");

const fileLabel = clsx(
  "inline-flex min-h-13 cursor-pointer items-center justify-center rounded-xl border border-rule-strong px-4 text-base font-medium",
  "hover:bg-ground-sunken",
  "has-[+input:focus-visible]:outline-2 has-[+input:focus-visible]:outline-offset-2 has-[+input:focus-visible]:outline-ink",
);

const fileInput = clsx("sr-only");

const panel = clsx("flex w-full flex-col gap-3 rounded-2xl bg-ground-sunken p-4");

const panelTitle = clsx("m-0 text-base font-medium break-words");

const errors = clsx("m-0 flex list-disc flex-col gap-1 pl-5 text-sm text-ink-soft");

export const settingsScreenClasses = {
  selector: clsx("ml-3 min-h-11 rounded-lg border border-rule bg-ground-raised px-3 text-base"),
  screen,
  title,
  section,
  heading,
  text,
  meta,
  warning,
  goalForm,
  buttons,
  fileLabel,
  fileInput,
  panel,
  panelTitle,
  errors,
};
