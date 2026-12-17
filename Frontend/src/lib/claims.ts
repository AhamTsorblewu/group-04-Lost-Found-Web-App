import type { Claim, ClaimStatus } from "../types/api";
import { formatDateTime } from "./format.ts";

/** The claim form has an extra "additional notes" box; the API has one `details` text */
const NOTES_MARKER = "\n\nAdditional notes:\n";
export const MAX_DETAILS = 2000;

export const joinDetails = (details: string, notes: string) =>
  notes.trim() ? `${details.trim()}${NOTES_MARKER}${notes.trim()}` : details.trim();

// Browsers turn "\n" into "\r\n" in submitted form data, so accept both
const NOTES_PATTERN = /\r?\n\r?\nAdditional notes:\r?\n/;

export const splitDetails = (text: string) => {
  const match = NOTES_PATTERN.exec(text);
  return match
    ? { details: text.slice(0, match.index), notes: text.slice(match.index + match[0].length) }
    : { details: text, notes: "" };
};

/** Statuses in which the finder can still approve or reject */
export const UNDECIDED: ClaimStatus[] = ["Pending", "Under Review"];
/** Statuses in which either party can ask an admin to step in */
export const DISPUTABLE: ClaimStatus[] = ["Pending", "Under Review", "Approved", "Rejected"];

export type Stage = { label: string; state: string; note: string };

const STAGE_LABELS: Record<ClaimStatus, string> = {
  Pending: "Claim submitted",
  "Under Review": "Under review",
  Approved: "Approved",
  Rejected: "Rejected",
  Disputed: "Disputed",
  Returned: "Item returned",
};
// Notes the system writes itself add nothing to the timeline
const BORING_NOTES = ["Claim submitted", "The finder is reviewing your claim"];

/** The claim's real history as timeline stages, plus what is expected next */
export function timelineStages(claim: Pick<Claim, "status" | "history">): Stage[] {
  const stages = claim.history.map((entry, index): Stage => {
    const last = index === claim.history.length - 1;
    const state = !last
      ? "done"
      : entry.status === "Rejected"
        ? "current result-rejected"
        : entry.status === "Disputed"
          ? "current result-disputed"
          : entry.status === "Pending" || entry.status === "Under Review"
            ? "current"
            : "done";
    const note = entry.note && !BORING_NOTES.includes(entry.note) ? ` · ${entry.note}` : "";
    return { label: STAGE_LABELS[entry.status], state, note: `${formatDateTime(entry.at)}${note}` };
  });

  const next: Partial<Record<ClaimStatus, string>> = {
    Pending: "Finder decision",
    "Under Review": "Finder decision",
    Approved: "Handover of the item",
    Disputed: "Admin review",
  };
  const upcoming = next[claim.status];
  if (upcoming) stages.push({ label: upcoming, state: "", note: "Upcoming" });
  return stages;
}
