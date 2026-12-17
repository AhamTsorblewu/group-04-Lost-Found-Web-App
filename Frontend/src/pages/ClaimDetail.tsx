import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { getClaim, openDispute } from "../api/claims";
import { ApiError, errorMessage } from "../api/client";
import { ContactCard } from "../components/ContactCard";
import { FormField } from "../components/FormField";
import { Icon } from "../components/Icon";
import { Modal } from "../components/Modal";
import { Page } from "../components/Page";
import { Banner, ErrorState, Loading } from "../components/States";
import { StatusBadge } from "../components/StatusBadge";
import { Timeline } from "../components/Timeline";
import { splitDetails } from "../lib/claims";
import { coverImage, formatDateTime, itemTypeLabel } from "../lib/format";
import { invalidateActivity } from "../lib/queryClient";
import { go } from "../lib/router";
import { useConfig } from "../config/AppConfig";
import { CLAIM_REFRESH_MS } from "../lib/timing";
import type { ClaimStatus } from "../types/api";

const STATUS_MESSAGES: Record<ClaimStatus, [string, string]> = {
  Pending: [
    "Awaiting finder review.",
    "Your claim has been submitted and is waiting for the finder to begin reviewing it.",
  ],
  "Under Review": [
    "Review in progress.",
    "The finder is currently reviewing your verification answers and evidence.",
  ],
  Approved: [
    "Claim approved.",
    "Permitted contact details have been released so you can arrange the return.",
  ],
  Rejected: [
    "Claim rejected.",
    "The finder determined that the submitted evidence did not verify ownership. You can open a dispute if you think this is wrong.",
  ],
  Disputed: [
    "Claim under dispute review.",
    "This claim has been escalated and may be reviewed by an administrator.",
  ],
  Returned: ["Item returned.", "The finder has marked this item as handed back. This claim is complete."],
};

export function ClaimDetail({ claimRef }: { claimRef: string | null }) {
  const { limits, claimRules } = useConfig();
  const query = useQuery({
    queryKey: ["claim", claimRef],
    queryFn: () => getClaim(claimRef!),
    enabled: Boolean(claimRef),
    // The other person may decide while this page is open
    refetchInterval: CLAIM_REFRESH_MS,
  });
  const claim = query.data;
  const [modal, setModal] = useState(false);
  const [reason, setReason] = useState("");

  const dispute = useMutation({
    mutationFn: () => openDispute(claim!.ref, reason.trim()),
    onSuccess: async () => {
      await invalidateActivity();
      setModal(false);
      setReason("");
    },
  });

  // The finder of this item reviews claims on the review screen instead
  useEffect(() => {
    if (claim?.viewerRole === "finder") window.location.replace(`#review?ref=${claim.ref}`);
  }, [claim]);

  if (!claim || claim.viewerRole === "finder") {
    const missing =
      !claimRef || (query.error instanceof ApiError && [400, 404].includes(query.error.status));
    return (
      <Page route="claim-detail">
        {missing ? (
          <ErrorState
            message={"This claim doesn't exist, or it isn't yours to view."}
            onRetry={() => go("claims")}
          />
        ) : query.isError ? (
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        ) : (
          <Loading />
        )}
      </Page>
    );
  }

  const item = claim.item;
  const [statusTitle, statusText] = STATUS_MESSAGES[claim.status];
  const tone =
    claim.status === "Rejected"
      ? "error"
      : claim.status === "Approved" || claim.status === "Returned"
        ? "success"
        : claim.status === "Disputed"
          ? "warning"
          : "info";
  const icon =
    tone === "success" ? "check" : tone === "error" || tone === "warning" ? "alert" : "bell";
  const { details, notes } = splitDetails(claim.details);
  const proofCount = claim.proofFiles.length;

  return (
    <Page route="claim-detail">
      <div className="breadcrumbs">
        <button onClick={() => go("claims")}>My Claims</button>
        <span>/</span>
        <b>{claim.ref}</b>
      </div>
      <div className="claim-heading">
        <div>
          <StatusBadge status={claim.status} />
          <h1>Claim Details</h1>
          <p>
            Claim <b>{claim.ref}</b> for {item?.title ?? "a removed listing"}
          </p>
        </div>
        {item && (
          <button className="btn btn-secondary" onClick={() => go("item", { id: item._id })}>
            View item listing
          </button>
        )}
      </div>
      <div className="detail-columns">
        <div>
          <div className="panel">
            <h2>Claim progress</h2>
            <Timeline claim={claim} />
            <div className={`${tone}-banner`}>
              <Icon name={icon} />
              <p>
                <b>{statusTitle}</b> {statusText}
              </p>
            </div>
            {claim.viewerRole === "claimant" && claimRules.disputable.includes(claim.status) && (
              <div className="claim-actions">
                <button className="btn btn-secondary" onClick={() => setModal(true)}>
                  <Icon name="alert" size={16} /> Open a dispute
                </button>
              </div>
            )}
          </div>
          {claim.contact && (
            <ContactCard
              title={claim.viewerRole === "claimant" ? "Finder’s contact details" : "Claimant’s contact details"}
              contact={claim.contact}
            />
          )}
          {claim.dispute && (
            <div className="panel">
              <h2>Dispute</h2>
              <p>
                Opened by <b>{claim.dispute.openedBy?.name ?? "a former user"}</b> on{" "}
                {formatDateTime(claim.dispute.openedAt)}.
              </p>
              <div className="answer-box">
                <small>Reason given</small>
                <p>{claim.dispute.reason}</p>
              </div>
              {claim.dispute.outcome && (
                <div className="answer-box">
                  <small>
                    Administrator’s decision: {claim.dispute.outcome} ·{" "}
                    {formatDateTime(claim.dispute.resolvedAt)}
                  </small>
                  <p>{claim.dispute.resolutionNote}</p>
                </div>
              )}
            </div>
          )}
          <div className="panel">
            <h2>Your verification package</h2>
            {[
              ["1", "Secret question", "Answer submitted securely"],
              [
                "2",
                "Proof of ownership",
                proofCount ? `${proofCount} file${proofCount === 1 ? "" : "s"} uploaded` : "No files uploaded",
              ],
              ["3", "Specific details", details + (notes ? ` — ${notes}` : "")],
            ].map(([n, title, text]) => (
              <div className="verification-row" key={n}>
                <span>{n}</span>
                <div>
                  <b>{title}</b>
                  <p>{text}</p>
                </div>
                <Icon name="check" />
              </div>
            ))}
          </div>
        </div>
        <aside>
          {item && (
            <div className="side-item">
              <img src={coverImage(item)} alt="" />
              <StatusBadge status={itemTypeLabel(item.type)} />
              <h3>{item.title}</h3>
              <p>{item.category}</p>
              <span>
                <Icon name="pin" size={15} />
                {item.location}
              </span>
            </div>
          )}
          <div className={`${tone === "success" ? "info" : tone}-banner`}>
            <Icon name="bell" />
            <p>
              <b>{statusTitle}</b> {statusText}
            </p>
          </div>
        </aside>
      </div>
      {modal && (
        <Modal title="Open a dispute?" onClose={() => setModal(false)}>
          <p>
            An administrator will review the full claim record and decide. Both of you will be
            notified. Explain why you are asking for a review.
          </p>
          <FormField
            label="Reason"
            required
            hint={`At least ${limits.disputeReasonMin} characters.`}
            error={dispute.error instanceof ApiError ? dispute.error.fields.reason : undefined}
          >
            <textarea
              className="short"
              maxLength={limits.note}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </FormField>
          {dispute.isError && !(dispute.error instanceof ApiError && dispute.error.fields.reason) && (
            <Banner tone="error">{errorMessage(dispute.error)}</Banner>
          )}
          <div className="modal-actions">
            <button className="btn btn-secondary" onClick={() => setModal(false)}>
              Cancel
            </button>
            <button
              className="btn btn-primary"
              disabled={dispute.isPending || reason.trim().length < limits.disputeReasonMin}
              onClick={() => dispute.mutate()}
            >
              {dispute.isPending ? "Sending…" : "Open dispute"}
            </button>
          </div>
        </Modal>
      )}
    </Page>
  );
}
