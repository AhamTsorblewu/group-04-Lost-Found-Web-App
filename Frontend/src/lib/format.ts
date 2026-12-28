import { fileUrl } from "../api/client.ts";
import type { Item, ItemStatus, ItemType } from "../types/api";

export function itemTypeLabel(type: ItemType) {
  return type === "found" ? "Found" : "Lost";
}

const ITEM_STATUS_LABELS: Record<ItemStatus, string> = {
  active: "Active",
  claimed: "Claimed",
  returned: "Returned",
  removed: "Removed",
};
export const itemStatusLabel = (status: ItemStatus) => ITEM_STATUS_LABELS[status];

export const NO_PHOTO = "/assets/no-photo.svg";
/** A stored photo (site-relative "/uploads/…" or an absolute Cloudinary URL) as a loadable URL */
export const photoUrl = (stored: string) => fileUrl(stored);
export const coverImage = (item?: { images?: string[] } | null) => {
  const first = item?.images?.[0];
  return first ? photoUrl(first) : NO_PHOTO;
};

export const DAY_MS = 24 * 60 * 60 * 1000;

// How dates, times and numbers are written. Dates are day-month-year, as in Ghana, and times are
// 12-hour; both are shown in the viewer's own time zone, except a date picked in a form (which is
// a calendar day, kept as UTC midnight, so it is shown in UTC as that same day).
export const DATE_LOCALE = "en-GB";
const TIME_LOCALE = "en-US";
const NUMBER_LOCALE = "en-US";

/** 1,234 */
export const formatNumber = (value: number) => value.toLocaleString(NUMBER_LOCALE);

/** "Today, 10:24 AM", "Yesterday, 3:00 PM" or "18 Jun 2025" */
export function formatDate(iso?: string) {
  if (!iso) return "—";
  const date = new Date(iso);
  // A date picked in a form is stored as midnight UTC: show that calendar day, without a time
  const dateOnly =
    date.getUTCHours() === 0 && date.getUTCMinutes() === 0 && date.getUTCSeconds() === 0;
  const timeZone = dateOnly ? "UTC" : undefined;
  // "en-CA" is only used to get a YYYY-MM-DD key for comparing calendar days
  const day = (value: Date) => value.toLocaleDateString("en-CA", { timeZone });

  const relative =
    day(date) === day(new Date())
      ? "Today"
      : day(date) === day(new Date(Date.now() - DAY_MS))
        ? "Yesterday"
        : null;

  if (relative) {
    return dateOnly
      ? relative
      : `${relative}, ${date.toLocaleTimeString(TIME_LOCALE, { hour: "numeric", minute: "2-digit" })}`;
  }
  return date.toLocaleDateString(DATE_LOCALE, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone,
  });
}

/** "18 Jun 2025, 10:42 AM" */
export function formatDateTime(iso?: string) {
  if (!iso) return "—";
  const date = new Date(iso);
  const day = date.toLocaleDateString(DATE_LOCALE, { day: "numeric", month: "short", year: "numeric" });
  const time = date.toLocaleTimeString(TIME_LOCALE, { hour: "numeric", minute: "2-digit" });
  return `${day}, ${time}`;
}

export function timeAgo(iso?: string) {
  if (!iso) return "—";
  const elapsed = Date.now() - new Date(iso).getTime();
  const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"} ago`;
  if (elapsed < 60_000) return "Just now";
  if (elapsed < 60 * 60_000) return plural(Math.floor(elapsed / 60_000), "minute");
  if (elapsed < DAY_MS) return plural(Math.floor(elapsed / (60 * 60_000)), "hour");
  if (elapsed < 2 * DAY_MS) return "Yesterday";
  if (elapsed < 7 * DAY_MS) return plural(Math.floor(elapsed / DAY_MS), "day");
  return formatDate(iso);
}

/** The value an <input type="date"> expects */
export const toDateInput = (iso?: string) => (iso ? new Date(iso).toISOString().slice(0, 10) : "");

export const initials = (name?: string) =>
  (name ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("") || "?";

/** "Kwame Mensah" -> "Kwame M.", so public pages don't show full names */
export const shortName = (name?: string) => {
  const [first = "", ...rest] = (name ?? "").split(/\s+/).filter(Boolean);
  const last = rest.at(-1);
  return last ? `${first} ${last[0]}.` : first;
};

export const plural = (count: number, word: string) =>
  `${formatNumber(count)} ${word}${count === 1 ? "" : "s"}`;

export const isOwnItem = (item: Pick<Item, "postedBy">, user: { _id: string } | null) =>
  Boolean(user) &&
  (typeof item.postedBy === "string" ? item.postedBy : item.postedBy?._id) === user!._id;

/** Cuts long text at a word boundary and adds an ellipsis */
export function truncate(text: string, max: number) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}
