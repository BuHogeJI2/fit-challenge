import clsx from "clsx";

const form = clsx("flex flex-col gap-5");

const error = clsx("text-sm font-medium text-danger");

const actions = clsx("flex flex-col gap-2");

export const weightEntryFormClasses = {
  form,
  error,
  actions,
};
