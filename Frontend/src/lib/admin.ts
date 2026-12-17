import type { AdminStats } from "../types/api";
import { DATE_LOCALE } from "./format.ts";

const ACTIONS: Record<string, string> = {
  "claim.submitted": "Claim submitted",
  "claim.approved": "Claim approved",
  "claim.rejected": "Claim rejected",
  "claim.returned": "Item marked returned",
  "dispute.opened": "Claim disputed",
  "dispute.resolved.approve": "Dispute resolved: approved",
  "dispute.resolved.reject": "Dispute resolved: rejected",
  "dispute.resolved.dismiss": "Dispute dismissed",
  "item.removed": "Listing closed",
  "item.removed_by_admin": "Listing removed by admin",
  "user.suspended": "User suspended",
  "user.reactivated": "User reactivated",
  "verification.approved": "Verification approved",
  "verification.rejected": "Verification rejected",
};

/** A readable name for an audit action code; unknown codes are tidied rather than hidden */
export const actionLabel = (action: string) =>
  ACTIONS[action] ??
  action.replace(/[._]+/g, " ").replace(/^./, (c) => c.toUpperCase());

export const actionIcon = (action: string) =>
  action.startsWith("dispute") || action.includes("rejected") || action.includes("suspended")
    ? "alert"
    : action.startsWith("item")
      ? "plus"
      : "check";

/** The audit filter offers these groups: the API matches an action by prefix */
export const AUDIT_GROUPS: [value: string, label: string][] = [
  ["", "All events"],
  ["claim", "Claims"],
  ["dispute", "Disputes"],
  ["item", "Listings"],
  ["user", "Users"],
  ["verification", "Verifications"],
];

/** Axis for the 7-day chart: a top value that is a multiple of 3 and its four tick labels */
export function chartScale(daily: AdminStats["daily"]) {
  const biggest = Math.max(0, ...daily.flatMap((d) => [d.posted, d.returned]));
  const top = Math.max(3, Math.ceil(biggest / 3) * 3);
  return { top, ticks: [top, (top / 3) * 2, top / 3, 0], empty: biggest === 0 };
}

export const weekday = (isoDate: string) =>
  new Date(`${isoDate}T00:00:00Z`).toLocaleDateString(DATE_LOCALE, { weekday: "short", timeZone: "UTC" });
