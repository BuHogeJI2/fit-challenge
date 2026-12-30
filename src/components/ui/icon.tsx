import { iconClasses } from "./icon.styles";

const icons = {
  Today: "M3 10 12 3 21 10 M5 9v12h5v-7h4v7h5V9",
  Train: "M2 10v4m3-8v12m3-10v8m0-4h8m0-4v8m3-10v12m3-8v4",
  Food: "M5 3v6a3 3 0 0 0 6 0V3M8 3v18M19 21V3c-3 3-4 7-4 11h4",
  Progress: "M3 3v17h18M6 15l4-6 4 3 6-8",
  Plus: "M5 12h14M12 5v14",
  Minus: "M5 12h14",
  More: "M5 12h.01M12 12h.01M19 12h.01",
  Check: "m4 12 5 5L20 6",
  Circle: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0",
  Edit: "M4 16 17 3l4 4L8 20l-5 1Z M14 6l4 4",
  Star: "m12 2 3 6.5 7 .9-5.2 5 1.4 7L12 18l-6.2 3.4 1.4-7-5.2-5 7-.9Z",
  Left: "m15 6-6 6 6 6",
  Right: "m9 6 6 6-6 6",
  Down: "m6 9 6 6 6-6",
  Search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6",
};

export function Icon({
  name,
  filled,
  className,
}: {
  name: keyof typeof icons;
  filled?: boolean;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className={className ?? iconClasses.inline}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={name === "More" ? 3.5 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name]} />
    </svg>
  );
}
