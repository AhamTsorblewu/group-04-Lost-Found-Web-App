import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  listVerifications,
  reviewVerification,
  verificationDocumentUrl,
} from "../../api/admin";
import { errorMessage } from "../../api/client";
import { AdminShell } from "../../components/AdminShell";
import { useConfig } from "../../config/AppConfig";
import { FormField } from "../../components/FormField";
import { Icon } from "../../components/Icon";
import { Modal } from "../../components/Modal";
import { Banner, EmptyState, ErrorState, Loading } from "../../components/States";
import { formatDate, initials } from "../../lib/format";
import { invalidateActivity } from "../../lib/queryClient";
import type { User, VerificationStatus } from "../../types/api";

const TABS: [VerificationStatus, string][] = [
  ["pending", "Awaiting review"],
  ["approved", "Approved"],
  ["rejected", "Rejected"],
];

export function AdminVerifications() {
  const { limits } = useConfig();
  const [tab, setTab] = useState<VerificationStatus>("pending");
  const [target, setTarget] = useState<{ user: User; decision: "approve" | "reject" } | null>(null);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");

  const list = useQuery({
    queryKey: ["admin", "verifications", tab],
    queryFn: () => listVerifications(tab),
  });

  const review = useMutation({
    mutationFn: () => reviewVerification(target!.user._id, target!.decision, note.trim() || undefined),
    onSuccess: async () => {
      await invalidateActivity();
      setMessage(
        `${target!.user.name}’s verification was ${target!.decision === "approve" ? "approved" : "rejected"} and they have been told.`,
      );
      setTarget(null);
      setNote("");
    },
  });

  const rejecting = target?.decision === "reject";
  const noteMissing = rejecting && !note.trim();
  const users = list.data;

  return (
    <AdminShell
      route="admin-verifications"
      title="Student Verifications"
      subtitle="Check each student’s document before marking their account as verified."
    >
      {message && <Banner tone="success">{message}</Banner>}
      <div className="table-card">
        <div className="tabs">
          {TABS.map(([value, label]) => (
            <button key={value} className={tab === value ? "active" : ""} onClick={() => setTab(value)}>
              {label}
            </button>
          ))}
        </div>
        {list.isError ? (
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        ) : !users ? (
          <Loading />
        ) : users.length === 0 ? (
          <EmptyState
            icon="check"
            title={tab === "pending" ? "Nothing to review" : "No records"}
            text={tab === "pending" ? "New verification requests will appear here." : "Nothing here yet."}
          />
        ) : (
          <div className="responsive-table">
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Student ID</th>
                  <th>Programme</th>
                  <th>Submitted</th>
                  <th>Document</th>
                  <th>{tab === "pending" ? "" : "Decision"}</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const v = u.verification;
                  return (
                    <tr key={u._id}>
                      <td>
                        <div className="table-item">
                          <span className="avatar">{initials(u.name)}</span>
                          <span>
                            <b>{u.name}</b>
                            <small>{u.email}</small>
                          </span>
                        </div>
                      </td>
                      <td>{u.studentId ?? "—"}</td>
                      <td>{u.programme ?? "—"}</td>
                      <td>{formatDate(v?.submittedAt)}</td>
                      <td>
                        {v?.hasDocument ? (
                          <a
                            className="table-action"
                            href={verificationDocumentUrl(u._id)}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            View document <Icon name="eye" size={15} />
                          </a>
                        ) : (
                          "None"
                        )}
                      </td>
                      <td>
                        {tab === "pending" ? (
                          <div className="table-actions">
                            <button
                              className="table-action"
                              aria-label={`Approve ${u.name}`}
                              onClick={() => {
                                setMessage("");
                                setTarget({ user: u, decision: "approve" });
                              }}
                            >
                              Approve
                            </button>
                            <button
                              className="table-action danger-action"
                              aria-label={`Reject ${u.name}`}
                              onClick={() => {
                                setMessage("");
                                setTarget({ user: u, decision: "reject" });
                              }}
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span>
                            {formatDate(v?.reviewedAt)}
                            {v?.note && <small className="muted-note"> “{v.note}”</small>}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {target && (
        <Modal
          title={rejecting ? "Reject this verification?" : "Approve this verification?"}
          onClose={() => !review.isPending && setTarget(null)}
        >
          <div className="modal-item">
            <span className="avatar">{initials(target.user.name)}</span>
            <span>
              <b>{target.user.name}</b>
              <small>{target.user.studentId ?? target.user.email}</small>
            </span>
          </div>
          <p>
            {rejecting
              ? "The student is told why, and can submit a new document."
              : "The student is marked as verified and told straight away."}
          </p>
          <FormField label={rejecting ? "Reason (shared with the student)" : "Note (optional)"} required={rejecting}>
            <textarea className="short" maxLength={limits.shortNote} value={note} onChange={(e) => setNote(e.target.value)} />
          </FormField>
          {review.isError && <Banner tone="error">{errorMessage(review.error)}</Banner>}
          <div className="modal-actions">
            <button className="btn btn-secondary" disabled={review.isPending} onClick={() => setTarget(null)}>
              Cancel
            </button>
            <button
              className={`btn ${rejecting ? "btn-danger" : "btn-primary"}`}
              disabled={review.isPending || noteMissing}
              onClick={() => review.mutate()}
            >
              {review.isPending ? "Saving…" : rejecting ? "Reject" : "Approve"}
            </button>
          </div>
        </Modal>
      )}
    </AdminShell>
  );
}
