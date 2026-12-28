import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { getClaim, markReturned, openDispute, reviewClaim } from "../api/claims";
import { ApiError, errorMessage } from "../api/client";
import { ContactCard } from "../components/ContactCard";
import { FormField } from "../components/FormField";
import { Icon } from "../components/Icon";
import { Modal } from "../components/Modal";
import { Page } from "../components/Page";
import { ProofFile } from "../components/ProofFile";
import { Banner, ErrorState, Loading } from "../components/States";
import { StatusBadge } from "../components/StatusBadge";
import { splitDetails } from "../lib/claims";
import { coverImage, formatDateTime, initials } from "../lib/format";
import { invalidateActivity } from "../lib/queryClient";
import { go } from "../lib/router";
import { useConfig } from "../config/AppConfig";
import { CLAIM_REFRESH_MS } from "../lib/timing";
import type { Claim } from "../types/api";

type Action = "approve" | "reject" | "dispute" | "returned";

const OUTCOMES: Record<string, { title: string; text: string; icon: string }> = {
  Approved: {
    title: "Approved",
    text: "The claimant has been notified. Permitted contact details are now available to both parties.",
    icon: "check",
  },
  Rejected: {
    title: "Rejected",
    text: "The claimant has been notified. Your review note is included with the decision.",
    icon: "close",
  },
  Disputed: {
    title: "Escalated",
    text: "An administrator will review the claim and notify both of you.",
    icon: "check",
  },
  Returned: {
    title: "Returned",
    text: "The listing is closed and the claimant has been notified.",
    icon: "check",
  },
};

export function ReviewClaim({ claimRef }: { claimRef: string | null }) {
  const { limits, claimRules } = useConfig();
  const query = useQuery({
    queryKey: ["claim", claimRef],
    queryFn: () => getClaim(claimRef!),
    enabled: Boolean(claimRef),
    // The other person may decide while this page is open
    refetchInterval: CLAIM_REFRESH_MS,
  });
  const claim = query.data;
  const [modal, setModal] = useState<Action | null>(null);
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");
  const [done, setDone] = useState<Claim | null>(null);

  const act = useMutation({
    mutationFn: (action: Action) => {
      const trimmed = note.trim() || undefined;
      if (action === "dispute") return openDispute(claim!.ref, reason.trim());
      if (action === "returned") return markReturned(claim!.ref, trimmed);
      return reviewClaim(claim!.ref, action, trimmed);
    },
    onSuccess: async (updated) => {
      await invalidateActivity();
      setModal(null);
      setDone(updated);
    },
  });

  // Claimants see their own claim on the claim-detail screen
  useEffect(() => {
    if (claim?.viewerRole === "claimant") window.location.replace(`#claim-detail?ref=${claim.ref}`);
  }, [claim]);

  if (!claim || claim.viewerRole === "claimant") {
    const missing =
      !claimRef || (query.error instanceof ApiError && [400, 404].includes(query.error.status));
    return (
      <Page route="review">
        {missing ? (
          <ErrorState
            message={"This claim doesn't exist, or you can't review it."}
            onRetry={() => go("received")}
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
  const claimant = claim.claimant?.name ?? "a former user";

  if (done) {
    const outcome = OUTCOMES[done.status] ?? OUTCOMES.Approved;
    return (
      <Page route="review">
        <div className="success-wrap">
          <div className="success-card">
            <span className={`success-hero ${done.status === "Rejected" ? "reject" : ""}`}>
              <Icon name={outcome.icon} size={34} />
            </span>
            <span className="eyebrow">Decision recorded</span>
            <h1>Claim {outcome.title}</h1>
            <p>{outcome.text}</p>
            <div className="confirmation-item">
              <img src={coverImage(item)} alt="" />
              <div>
                <small>{done.ref}</small>
                <h3>{item?.title ?? "Removed listing"}</h3>
                <span>{claimant}</span>
              </div>
              <StatusBadge status={done.status} />
            </div>
            <button className="btn btn-primary" onClick={() => go("received")}>
              Return to Claims
            </button>
          </div>
        </div>
      </Page>
    );
  }

  const isFinder = claim.viewerRole === "finder";
  const undecided = claimRules.open.includes(claim.status);
  const { details, notes } = splitDetails(claim.details);
  const fieldErrors = act.error instanceof ApiError ? act.error.fields : {};

  return (
    <Page route="review">
      <div className="breadcrumbs">
        <button onClick={() => go("received")}>Claims Received</button>
        <span>/</span>
        <b>{claim.ref}</b>
      </div>
      <div className="claim-heading">
        <div>
          <StatusBadge status={claim.status} />
          <h1>Review Claim</h1>
          <p>
            Submitted by {claimant} · {formatDateTime(claim.createdAt)}
          </p>
        </div>
        <div className="secure-view">
          <Icon name="shield" /> {isFinder ? "Authorised finder view" : "Administrator view"}
        </div>
      </div>
      <div className="review-layout">
        <div>
          {item && (
            <div className="panel review-item">
              <img src={coverImage(item)} alt="" />
              <div>
                <small>ITEM {item.ref}</small>
                <h2>{item.title}</h2>
                <p>{item.category}</p>
                <span>
                  <Icon name="pin" size={15} />
                  {item.location}
                </span>
              </div>
            </div>
          )}
          <div className="layer-card">
            <div className="layer-head">
              <span>1</span>
              <div>
                <small>VERIFICATION LAYER 1</small>
                <h2>Secret question</h2>
              </div>
              {claim.answerMatches !== undefined && (
                <em
                  className={`status answer-match ${claim.answerMatches ? "status-approved" : "status-rejected"}`}
                >
                  {claim.answerMatches ? "Answer matches" : "Answer doesn’t match"}
                </em>
              )}
            </div>
            <div className="question-box">
              <small>Question you created</small>
              <b>{item?.verificationQuestion ?? "—"}</b>
            </div>
            <div className="answer-box">
              <small>Claimant’s answer</small>
              <p>{claim.answer}</p>
            </div>
            <div className="protected">
              <Icon name="lock" size={16} /> The stored expected answer remains protected.
            </div>
          </div>
          <div className="layer-card">
            <div className="layer-head">
              <span>2</span>
              <div>
                <small>VERIFICATION LAYER 2</small>
                <h2>Proof of ownership</h2>
              </div>
            </div>
            {claim.proofFiles.length ? (
              claim.proofFiles.map((file, i) => (
                <ProofFile key={file.index} file={file} position={i + 1} />
              ))
            ) : (
              <p className="muted-note">The claimant didn’t upload any proof files.</p>
            )}
          </div>
          <div className="layer-card">
            <div className="layer-head">
              <span>3</span>
              <div>
                <small>VERIFICATION LAYER 3</small>
                <h2>Specific details</h2>
              </div>
            </div>
            <p className="claim-text">{details}</p>
            {notes && (
              <div className="answer-box">
                <small>Additional note</small>
                <p>{notes}</p>
              </div>
            )}
          </div>
          {claim.contact && (
            <ContactCard title="Claimant’s contact details" contact={claim.contact} />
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
        </div>
        <aside className="decision-panel">
          <div className="panel sticky">
            <h2>Make a decision</h2>
            {!isFinder ? (
              <p>
                Only the person who found the item can decide a claim. Administrators resolve
                disputes from the Disputes screen.
              </p>
            ) : undecided ? (
              <>
                <p>
                  Review all three verification layers before deciding. Every action is
                  audit-logged.
                </p>
                <FormField label="Review note (optional)">
                  <textarea
                    className="short"
                    maxLength={limits.note}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Add context for your decision"
                  />
                </FormField>
                <button className="btn btn-success full" onClick={() => setModal("approve")}>
                  <Icon name="check" /> Approve Claim
                </button>
                <button className="btn btn-danger-outline full" onClick={() => setModal("reject")}>
                  <Icon name="close" /> Reject Claim
                </button>
              </>
            ) : claim.status === "Approved" ? (
              <>
                <p>
                  You approved this claim. Once you have handed the item over, mark it as returned
                  to close the listing.
                </p>
                <button className="btn btn-success full" onClick={() => setModal("returned")}>
                  <Icon name="check" /> Mark as Returned
                </button>
              </>
            ) : (
              <p>
                This claim is <b>{claim.status.toLowerCase()}</b>
                {claim.status === "Disputed" && ": an administrator will decide it"}.
              </p>
            )}
            {isFinder && claimRules.disputable.includes(claim.status) && (
              <button className="btn btn-secondary full" onClick={() => setModal("dispute")}>
                <Icon name="alert" /> Flag for Admin Review
              </button>
            )}
            <div className="privacy-note">
              <Icon name="lock" />
              <p>
                Contact details are released only after approval. FindIt UG does not provide chat or
                delivery.
              </p>
            </div>
          </div>
        </aside>
      </div>
      {modal && (
        <Modal
          title={
            modal === "approve"
              ? "Approve this claim?"
              : modal === "reject"
                ? "Reject this claim?"
                : modal === "returned"
                  ? "Mark item as returned?"
                  : "Flag for admin review?"
          }
          onClose={() => !act.isPending && setModal(null)}
        >
          <div className="modal-item">
            <span className="avatar">{initials(claimant)}</span>
            <span>
              <b>{claimant}</b>
              <small>
                {claim.ref} · {item?.title}
              </small>
            </span>
          </div>
          <p>
            {modal === "approve"
              ? "Approval releases permitted contact information so both students can arrange the return. Any other open claims on this item will be closed."
              : modal === "reject"
                ? "The claimant will be notified of your decision. You may add a brief reason in the review note."
                : modal === "returned"
                  ? "This closes the listing and tells the claimant it has been handed back. It can’t be undone."
                  : "An administrator will review the full verification package and your reason."}
          </p>
          {modal === "dispute" && (
            <FormField
              label="Reason"
              required
              hint={`At least ${limits.disputeReasonMin} characters.`}
              error={fieldErrors.reason}
            >
              <textarea
                className="short"
                maxLength={limits.note}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </FormField>
          )}
          {act.isError && !fieldErrors.reason && <Banner tone="error">{errorMessage(act.error)}</Banner>}
          <div className="modal-actions">
            <button
              className="btn btn-secondary"
              disabled={act.isPending}
              onClick={() => setModal(null)}
            >
              Cancel
            </button>
            <button
              className={modal === "reject" ? "btn btn-danger" : "btn btn-primary"}
              disabled={act.isPending || (modal === "dispute" && reason.trim().length < limits.disputeReasonMin)}
              onClick={() => act.mutate(modal)}
            >
              {act.isPending
                ? "Saving…"
                : modal === "approve"
                  ? "Confirm Approval"
                  : modal === "reject"
                    ? "Confirm Rejection"
                    : modal === "returned"
                      ? "Mark as Returned"
                      : "Confirm Escalation"}
            </button>
          </div>
        </Modal>
      )}
    </Page>
  );
}
