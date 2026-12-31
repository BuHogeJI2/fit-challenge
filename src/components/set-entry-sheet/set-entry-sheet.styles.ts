import clsx from "clsx";

const form = clsx("flex flex-col gap-3 [&_input]:scroll-mb-20");

const sentence = clsx("text-base leading-normal tracking-tight");

const pillBase = clsx(
  "motion-press min-h-11 cursor-pointer rounded-full text-[0.9375rem]",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
);

const picks = clsx("grid grid-cols-5 gap-2");

const pick = clsx(pillBase, "border border-rule-strong hover:border-ink");

const pickActive = clsx(pillBase, "bg-ink text-ground");

const exercisePicker = clsx(
  "-mx-4 flex gap-2 overflow-x-auto px-4 pb-1",
  "data-[overflow-right=true]:[mask-image:linear-gradient(to_right,black_calc(100%_-_1.5rem),transparent)]",
  "data-[overflow-left=true]:[mask-image:linear-gradient(to_right,transparent,black_1.5rem)]",
  "[&[data-overflow-left=true][data-overflow-right=true]]:[mask-image:linear-gradient(to_right,transparent,black_1.5rem,black_calc(100%_-_1.5rem),transparent)]",
);

const chip = clsx(pillBase, "shrink-0 border border-rule-strong px-4 hover:border-ink");

const chipActive = clsx(pillBase, "shrink-0 border border-ink bg-ink px-4 text-ground");

const hint = clsx("m-0 text-sm text-ink-soft");

const error = clsx("m-0 text-sm font-medium");

const actions = clsx("sticky bottom-0 flex flex-col gap-2 bg-ground-raised py-2");
const trainingPicker = clsx("m-0 min-w-0 border-0 p-0");
const trainingLabel = clsx("mb-2 text-sm text-muted");
const trainingOptions = clsx("grid gap-2");

export const setEntrySheetClasses = {
  form,
  sentence,
  picks,
  pick,
  pickActive,
  exercisePicker,
  chip,
  chipActive,
  hint,
  error,
  actions,
  trainingPicker,
  trainingLabel,
  trainingOptions,
  summary: clsx("cursor-pointer min-h-11 py-3 text-sm text-accent"),
  destination: clsx(
    "relative flex flex-col justify-center min-h-11 border border-rule rounded-xl pl-3 pr-9 py-2 text-left text-sm wrap-anywhere aria-pressed:bg-tint aria-pressed:border-accent group",
  ),
  selected: clsx("absolute right-3 size-5 hidden group-aria-pressed:block text-accent"),
  destinationDetail: clsx("text-xs text-muted"),
};
