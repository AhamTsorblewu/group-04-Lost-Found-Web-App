import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { listAdminClaims, resolveDispute } from "../../api/admin";
import { ApiError } from "../../api/client";
import { getClaim } from "../../api/claims";
import { AdminShell } from "../../components/AdminShell";
import { useConfig } from "../../config/AppConfig";
import { FormField } from "../../components/FormField";
import { Icon } from "../../components/Icon";
import { Modal } from "../../components/Modal";
import { ProofFile } from "../../components/ProofFile";
import { Banner, EmptyState, ErrorState, Loading } from "../../components/States";
import { StatusBadge } from "../../components/StatusBadge";
import { Timeline } from "../../components/Timeline";
import { splitDetails } from "../../lib/claims";
import { coverImage, formatDate, formatDateTime, timeAgo } from "../../lib/format";
import { invalidateActivity } from "../../lib/queryClient";
import { go } from "../../lib/router";
import type { Claim } from "../../types/api";

type Outcome = "approve" | "reject" | "dismiss";

const SHELL = {
  route: "dispute" as const,
  title: "Dispute Review",
  subtitle: "Review the full claim record and document a fair, auditable decision.",
};

export function DisputeReview({ claimRef }: { claimRef: string | null }) {
  return (
    <AdminShell {...SHELL}>{claimRef ? <Case claimRef={claimRef} /> : <Queue />}</AdminShell>
  );
}

/** Every open dispute, oldest first */
function Queue() {
  const { pagination } = useConfig();
  const query = useQuery({
    queryKey: ["admin", "claims", "disputes"],
    queryFn: () => listAdminClaims({ status: "Disputed", limit: pagination.adminMax }),
  });
  if (query.isError) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  if (!query.data) return <Loading />;
  const claims = [...query.data.claims].sort(
    (a, b) => Date.parse(a.dispute?.openedAt ?? "") - Date.parse(b.dispute?.openedAt ?? ""),
  );
  if (!claims.length) {
    return (
      <EmptyState
        icon="check"
        title="No open disputes"
        text="Claims escalated by finders will appear here for review."
      />
    );
  }
  return (
    <div className="table-card">
      <div className="responsive-table">
        <table>
          <thead>
            <tr>
              <th>Claim</th>
              <th>Item</th>
              <th>Claimant</th>
              <th>Finder</th>
              <th>Escalated</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {claims.map((claim) => (
              <tr key={claim.ref}>
                <td>
                  <b>{claim.ref}</b>
                </td>
                <td>{claim.item?.title ?? "Removed listing"}</td>
                <td>{claim.claimant?.name ?? "—"}</td>
                <td>{claim.finder?.name ?? "—"}</td>
                <td>{timeAgo(claim.dispute?.openedAt)}</td>
                <td>
                  <button className="btn btn-secondary" onClick={() => go("dispute", { ref: claim.ref })}>
                    Review
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Case({ claimRef }: { claimRef: string }) {
  const { limits } = useConfig();
  const query = useQuery({
    queryKey: ["claim", claimRef],
    queryFn: () => getClaim(claimRef),
  });
  const [outcome, setOutcome] = useState<Outcome>("approve");
  const [note, setNote] = useState("");
  const [reviewed, setReviewed] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [done, setDone] = useState<Claim | null>(null);

  const resolve = useMutation({
    mutationFn: () => resolveDispute(claimRef, outcome, note.trim()),
    onSuccess: async (updated) => {
      await invalidateActivity();
      setDone(updated);
      setConfirm(false);
    },
    onError: () => setConfirm(false),
  });

  if (query.isError) {
    const missing = query.error instanceof ApiError && [400, 404].includes(query.error.status);
    return missing ? (
      <ErrorState message="This claim doesn't exist." onRetry={() => go("dispute")} />
    ) : (
      <ErrorState error={query.error} onRetry={() => query.refetch()} />
    );
  }
  const claim = query.data;
  if (!claim) return <Loading />;

  const item = claim.item;
  const dispute = claim.dispute;
  const { details, notes } = splitDetails(claim.details);
  const open = claim.status === "Disputed";
  const previous = dispute?.previousStatus;
  const lastDecision = [...claim.history].reverse().find((entry) => entry.status === previous);
  const noteError = note.trim().length < limits.resolutionNoteMin;
  const fieldErrors = resolve.error instanceof ApiError ? resolve.error.fields : {};

  const options: [Outcome, string][] = [
    ["approve", "Approve ownership claim"],
    ["reject", previous === "Rejected" ? "Uphold rejection" : "Reject claim"],
    ["dismiss", "Dismiss dispute (restore previous status)"],
  ];

  return (
    <>
      {done && (
        <div className="success-banner">
          <Icon name="check" />
          <p>
            <b>Decision recorded.</b> {claim.ref} is now {done.status.toLowerCase()}. Both parties
            have been notified and the audit log has been updated.
          </p>
        </div>
      )}
      {open ? (
        <div className="dispute-banner">
          <Icon name="alert" />
          <div>
            <b>Escalated claim · {claim.ref}</b>
            <p>
              {previous === "Rejected"
                ? "The finder rejected the claim and the claimant asked for review."
                : "The claim was escalated for administrator review."}
            </p>
          </div>
          <StatusBadge status="Disputed" />
        </div>
      ) : (
        !done && (
          <Banner tone="info">
            This claim isn’t disputed. It is {claim.status.toLowerCase()}
            {dispute?.outcome ? ` — a dispute was resolved on ${formatDate(dispute.resolvedAt)}` : ""}.
          </Banner>
        )
      )}
      <div className="review-layout admin-review">
        <div>
          <div className="panel case-summary">
            <div>
              <small>CLAIM REFERENCE</small>
              <b>{claim.ref}</b>
            </div>
            <div>
              <small>LISTING</small>
              <b>{item?.ref ?? "Removed"}</b>
            </div>
            <div>
              <small>FINDER</small>
              <b>{claim.finder?.name ?? "—"}</b>
            </div>
            <div>
              <small>CLAIMANT</small>
              <b>{claim.claimant?.name ?? "—"}</b>
            </div>
            <div>
              <small>SUBMITTED</small>
              <b>{formatDate(claim.createdAt)}</b>
            </div>
          </div>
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
                <small>VERIFICATION PACKAGE</small>
                <h2>Secret answer assessment</h2>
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
              <small>Question set by the finder</small>
              <b>{item?.verificationQuestion ?? "—"}</b>
            </div>
            <div className="answer-box">
              <small>Claimant response</small>
              <p>{claim.answer}</p>
            </div>
          </div>
          <div className="layer-card">
            <div className="layer-head">
              <span>2</span>
              <div>
                <small>SUPPORTING EVIDENCE</small>
                <h2>Proof and identifying details</h2>
              </div>
            </div>
            {claim.proofFiles.length ? (
              claim.proofFiles.map((file, i) => (
                <ProofFile key={file.index} file={file} position={i + 1} />
              ))
            ) : (
              <p className="muted-note">The claimant didn’t upload any proof files.</p>
            )}
            <p className="claim-text">{details}</p>
            {notes && (
              <div className="answer-box">
                <small>Additional note</small>
                <p>{notes}</p>
              </div>
            )}
          </div>
          <div className="panel">
            {previous && (
              <>
                <h2>Previous finder decision</h2>
                <div className={previous === "Rejected" ? "error-banner" : "info-banner"}>
                  <Icon name={previous === "Rejected" ? "close" : "clock"} />
                  <p>
                    <b>
                      {previous}
                      {lastDecision ? ` on ${formatDate(lastDecision.at)}` : ""}.
                    </b>{" "}
                    {lastDecision?.note ? `“${lastDecision.note}”` : "No note was left."}
                  </p>
                </div>
              </>
            )}
            {dispute && (
              <>
                <h3>Dispute reason</h3>
                <p className="claim-text">{dispute.reason}</p>
                <small className="muted-note">
                  Opened by {dispute.openedBy?.name ?? "a former user"} · {formatDateTime(dispute.openedAt)}
                </small>
              </>
            )}
            {dispute?.outcome && (
              <div className="answer-box">
                <small>
                  Resolved by {dispute.resolvedBy?.name ?? "an administrator"}: {dispute.outcome} ·{" "}
                  {formatDateTime(dispute.resolvedAt)}
                </small>
                <p>{dispute.resolutionNote}</p>
              </div>
            )}
          </div>
          <div className="panel">
            <h2>Claim timeline</h2>
            <Timeline claim={claim} />
          </div>
        </div>
        <aside className="decision-panel">
          <div className="panel sticky">
            <span className="eyebrow">Administrator decision</span>
            <h2>Resolve dispute</h2>
            {open ? (
              <>
                <FormField label="Decision">
                  <select value={outcome} onChange={(e) => setOutcome(e.target.value as Outcome)}>
                    {options.map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField
                  label="Decision note (shared with both parties)"
                  required
                  error={fieldErrors.note}
                >
                  <textarea
                    placeholder="Document the evidence considered and the basis for your decision"
                    maxLength={limits.note}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </FormField>
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={reviewed}
                    onChange={(e) => setReviewed(e.target.checked)}
                  />{" "}
                  I have reviewed the complete verification package
                </label>
                {resolve.isError && !Object.keys(fieldErrors).length && (
                  <Banner tone="error">{resolve.error.message}</Banner>
                )}
                <button
                  className="btn btn-primary full"
                  disabled={!reviewed || noteError || resolve.isPending}
                  onClick={() => setConfirm(true)}
                >
                  Record Decision
                </button>
              </>
            ) : (
              <p>
                {done
                  ? "The decision has been recorded."
                  : "There is nothing left to decide on this claim."}
              </p>
            )}
            <button className="btn btn-secondary full" onClick={() => go("dispute")}>
              Back to disputes
            </button>
          </div>
        </aside>
      </div>
      {confirm && (
        <Modal title="Record final decision?" onClose={() => !resolve.isPending && setConfirm(false)}>
          <p>
            This notifies both parties, shares your note with them and creates a permanent audit
            log entry. The decision can only be changed through a new dispute.
          </p>
          <div className="modal-item">
            <span>
              <b>{options.find(([value]) => value === outcome)?.[1]}</b>
              <small>{claim.ref}</small>
            </span>
          </div>
          <div className="modal-actions">
            <button
              className="btn btn-secondary"
              disabled={resolve.isPending}
              onClick={() => setConfirm(false)}
            >
              Cancel
            </button>
            <button
              className="btn btn-primary"
              disabled={resolve.isPending}
              onClick={() => resolve.mutate()}
            >
              {resolve.isPending ? "Recording…" : "Confirm Decision"}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
