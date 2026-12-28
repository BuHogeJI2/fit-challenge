import clsx from "clsx";

const frame = clsx("mx-auto flex min-h-screen w-full max-w-lg flex-col");

const main = clsx("flex flex-1 flex-col min-w-0 px-4 pb-[calc(var(--nav-height)+3rem)]");

export const appClasses = {
  frame,
  main,
};
