import type { NotificationType } from "../types/api";
import type { Route } from "../types/ui";

export type NotificationGroup = "claims" | "listings" | "account";

type Look = {
  title: string;
  icon: string;
  /** which colour the icon tile takes */
  tone: "info" | "good" | "bad";
  group: NotificationGroup;
};

const LOOKS: Record<NotificationType, Look> = {
  claim_received: { title: "New claim received", icon: "file", tone: "info", group: "claims" },
  claim_under_review: { title: "Claim under review", icon: "shield", tone: "info", group: "claims" },
  claim_approved: { title: "Claim approved", icon: "check", tone: "good", group: "claims" },
  claim_rejected: { title: "Claim rejected", icon: "close", tone: "bad", group: "claims" },
  claim_returned: { title: "Item returned", icon: "check", tone: "good", group: "claims" },
  dispute_opened: { title: "Dispute opened", icon: "alert", tone: "bad", group: "claims" },
  dispute_resolved: { title: "Dispute resolved", icon: "alert", tone: "info", group: "claims" },
  listing_removed: { title: "Listing removed", icon: "alert", tone: "bad", group: "listings" },
  verification_approved: { title: "Verification approved", icon: "shield", tone: "good", group: "account" },
  verification_rejected: { title: "Verification rejected", icon: "shield", tone: "bad", group: "account" },
};

const FALLBACK: Look = { title: "Update", icon: "bell", tone: "info", group: "account" };

export const describeNotification = (type: string): Look =>
  LOOKS[type as NotificationType] ?? FALLBACK;

/**
 * The server stores links like "/claims/CLM-10001" (its own URL scheme).
 * Returns the matching screen of this app, or null when there isn't one.
 */
export function notificationTarget(
  link?: string,
): { route: Route; params: Record<string, string> } | null {
  if (!link) return null;
  const claim = /^\/claims\/(CLM-\d+)$/i.exec(link);
  if (claim) return { route: "claim-detail", params: { ref: claim[1].toUpperCase() } };
  const dispute = /^\/admin\/claims\/(CLM-\d+)$/i.exec(link);
  if (dispute) return { route: "dispute", params: { ref: dispute[1].toUpperCase() } };
  if (link === "/my-items") return { route: "posted", params: {} };
  if (link === "/profile") return { route: "profile", params: {} };
  return null;
}
