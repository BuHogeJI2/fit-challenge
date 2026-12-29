import { differenceInDays, parseDateKey } from "./dates";

const toUtcDate = (dateKey: string) => {
  const parts = parseDateKey(dateKey);
  if (!parts) {
    throw new RangeError("Expected a valid YYYY-MM-DD date.");
  }

  const date = new Date(0);
  date.setUTCFullYear(parts.year, parts.month - 1, parts.day);
  return date;
};

const format = (dateKey: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(toUtcDate(dateKey));

export const formatFullDate = (key: string) => (parseDateKey(key) ? key.split("-").reverse().join(".") : "—");
export const formatShortDate = (key: string) => formatFullDate(key).slice(0, 5);
export const formatDateInContext = (key: string, today: string) =>
  key.slice(0, 4) === today.slice(0, 4) ? formatShortDate(key) : formatFullDate(key);
export function formatDateRange(start: string, end: string, today: string) {
  const label =
    start.slice(0, 4) === end.slice(0, 4) && start.slice(0, 4) === today.slice(0, 4)
      ? formatShortDate
      : formatFullDate;
  return label(start) + " – " + label(end);
}
export const formatLongDate = (key: string) => format(key, { weekday: "long" }) + ", " + formatFullDate(key);
export const formatWeekdayShort = (dateKey: string) => format(dateKey, { weekday: "short" });

export const formatDayOfMonth = (dateKey: string) => String(parseDateKey(dateKey)?.day ?? "");

export const formatMonthLabel = (monthKey: string, todayKey: string) =>
  format(
    `${monthKey}-01`,
    monthKey.slice(0, 4) === todayKey.slice(0, 4) ? { month: "long" } : { month: "long", year: "numeric" },
  );

export const formatRelativeDate = (dateKey: string, todayKey: string) => {
  const daysAgo = differenceInDays(todayKey, dateKey);

  if (daysAgo === 0) return "today";
  if (daysAgo === 1) return "yesterday";
  return formatDateInContext(dateKey, todayKey);
};

export const formatDayHeading = (dateKey: string, todayKey: string) => {
  const daysAgo = differenceInDays(todayKey, dateKey);

  if (daysAgo === 0) return "Today";
  if (daysAgo === 1) return "Yesterday";
  return formatLongDate(dateKey);
};
