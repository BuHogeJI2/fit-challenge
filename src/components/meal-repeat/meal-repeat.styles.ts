import clsx from "clsx";

export const repeatClasses = {
  group: clsx("@container rounded-2xl border border-rule bg-ground-raised px-3 divide-y divide-rule"),
  item: clsx(
    "grid grid-cols-1 items-center gap-2 py-3 [&>*]:col-span-full",
    "@min-[19rem]:grid-cols-[minmax(0,1fr)_auto] @min-[19rem]:[&>:first-child]:col-span-1 @min-[19rem]:[&>:nth-child(2)]:col-span-1",
    "[&_input]:scroll-mb-44",
  ),
  name: clsx("flex min-h-11 flex-col justify-center gap-1 text-left wrap-anywhere"),
  was: clsx("text-xs font-medium text-accent"),
};
