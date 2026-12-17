import { useMutation, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { getReceivedClaims, markReturned } from "../api/claims";
import { errorMessage } from "../api/client";
import { removeItem } from "../api/items";
import { FormField } from "../components/FormField";
import { Icon } from "../components/Icon";
import { Modal } from "../components/Modal";
import { Page } from "../components/Page";
import { Banner, ErrorState, Loading } from "../components/States";
import { StatusBadge } from "../components/StatusBadge";
import { useMyItems } from "../hooks/useMyItems";
import {
  coverImage,
  formatDate,
  formatDateTime,
  initials,
  itemStatusLabel,
} from "../lib/format";
import { invalidateActivity } from "../lib/queryClient";
import { go } from "../lib/router";
import { useConfig } from "../config/AppConfig";

export function ManageListing({ itemId }: { itemId: string | null }) {
  const { limits } = useConfig();
  const mine = useMyItems();
  const received = useQuery({ queryKey: ["claims", "received"], queryFn: () => getReceivedClaims() });
  const [modal, setModal] = useState<"return" | "close" | null>(null);
  const [note, setNote] = useState("");
  const [done, setDone] = useState("");

  const item = mine.data?.find((i) => i._id === itemId);
  const claims = useMemo(
    () => (received.data ?? []).filter((c) => c.item?._id === itemId),
    [received.data, itemId],
  );
  const approved = claims.find((c) => c.status === "Approved");

  const returned = useMutation({
    mutationFn: () => markReturned(approved!.ref, note.trim() || undefined),
    onSuccess: async () => {
      await invalidateActivity();
      setModal(null);
      setNote("");
      setDone("Item marked as returned. This listing is closed and no longer accepts claims.");
    },
  });
  const close = useMutation({
    mutationFn: () => removeItem(item!._id),
    onSuccess: async () => {
      await invalidateActivity();
      go("posted");
    },
  });

  // What happened on this listing, newest first
  const activity = useMemo(() => {
    if (!item) return [];
    const events = [{ title: "Listing published", at: item.createdAt }];
    for (const claim of claims) {
      for (const entry of claim.history) {
        events.push({
          title:
            entry.status === "Pending"
              ? `New claim received (${claim.ref})`
              : `Claim ${entry.status.toLowerCase()} (${claim.ref})`,
          at: entry.at,
        });
      }
    }
    return events.sort((a, b) => +new Date(b.at) - +new Date(a.at)).slice(0, 6);
  }, [item, claims]);

  if (!item) {
    return (
      <Page route="manage">
        {mine.isError ? (
          <ErrorState error={mine.error} onRetry={() => mine.refetch()} />
        ) : mine.isPending ? (
          <Loading />
        ) : (
          <ErrorState
            message={"This listing doesn't exist or isn't yours."}
            onRetry={() => go("posted")}
          />
        )}
      </Page>
    );
  }

  const found = item.type === "found";
  // Once a claim is approved the item is committed to its owner: finish or dispute it instead
  const open = item.status === "active";
  const editable = item.status !== "returned" && item.status !== "removed";

  return (
    <Page route="manage">
      <div className="breadcrumbs">
        <button onClick={() => go("posted")}>My Posted Items</button>
        <span>/</span>
        <b>{item.ref}</b>
      </div>
      <div className="claim-heading">
        <div>
          <StatusBadge status={itemStatusLabel(item.status)} />
          <h1>{item.title}</h1>
          <p>
            Listing {item.ref} · Posted {formatDate(item.createdAt)}
          </p>
        </div>
        <div className="action-row">
          <button
            className="btn btn-secondary"
            disabled={!editable}
            onClick={() => go("edit", { id: item._id })}
          >
            Edit Listing
          </button>
          {found && (
            <button className="btn btn-primary" onClick={() => go("received")}>
              View Claims <span className="count">{claims.length}</span>
            </button>
          )}
        </div>
      </div>
      {done && (
        <div className="success-banner">
          <Icon name="check" />
          <p>
            <b>Done.</b> {done}
          </p>
        </div>
      )}
      {item.status === "removed" && (
        <Banner tone="warning">This listing was closed and is no longer public.</Banner>
      )}
      <div className="detail-columns manage-columns">
        <div>
          <div className="panel listing-panel">
            <img src={coverImage(item)} alt="" />
            <div className="listing-details">
              <h2>Listing details</h2>
              <p>{item.description}</p>
              <dl>
                <div>
                  <dt>Category</dt>
                  <dd>{item.category}</dd>
                </div>
                <div>
                  <dt>{found ? "Found at" : "Last seen at"}</dt>
                  <dd>{item.location}</dd>
                </div>
                <div>
                  <dt>{found ? "Date found" : "Date lost"}</dt>
                  <dd>{formatDate(item.date)}</dd>
                </div>
                {found && (
                  <div>
                    <dt>Claims received</dt>
                    <dd>{received.isPending ? "…" : claims.length}</dd>
                  </div>
                )}
              </dl>
            </div>
          </div>
          {found && (
            <div className="panel">
              <div className="section-head">
                <h2>Associated claims</h2>
                <button className="text-link" onClick={() => go("received")}>
                  View all
                </button>
              </div>
              {received.isError ? (
                <ErrorState error={received.error} onRetry={() => received.refetch()} />
              ) : received.isPending ? (
                <Loading />
              ) : claims.length === 0 ? (
                <p className="muted-note">No claims have been submitted for this item yet.</p>
              ) : (
                claims.slice(0, 3).map((claim) => (
                  <div className="mini-claim" key={claim.ref}>
                    <span className="avatar">{initials(claim.claimant?.name ?? "")}</span>
                    <div>
                      <b>{claim.claimant?.name ?? "Former user"}</b>
                      <small>
                        {claim.ref} · {formatDate(claim.createdAt)}
                      </small>
                    </div>
                    <StatusBadge status={claim.status} />
                    <button aria-label={`Review ${claim.ref}`} onClick={() => go("review", { ref: claim.ref })}>
                      <Icon name="chevron" />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
        <aside>
          <div className="panel">
            <h2>Listing actions</h2>
            <button
              className="action-option"
              disabled={!editable}
              onClick={() => go("edit", { id: item._id })}
            >
              <Icon name="file" />
              <span>
                <b>Edit listing</b>
                <small>Update public item details</small>
              </span>
              <Icon name="chevron" />
            </button>
            {found && (
              <button
                className="action-option success"
                onClick={() => setModal("return")}
                disabled={!approved}
              >
                <Icon name="check" />
                <span>
                  <b>Mark as returned</b>
                  <small>
                    {approved
                      ? "Close this listing after handover"
                      : "Available once you approve a claim"}
                  </small>
                </span>
                <Icon name="chevron" />
              </button>
            )}
            <button
              className="action-option danger"
              onClick={() => setModal("close")}
              disabled={!open}
            >
              <Icon name="close" />
              <span>
                <b>Close listing</b>
                <small>
                  {item.status === "claimed"
                    ? "Not available while a claim is approved"
                    : "Remove it from FindIt UG"}
                </small>
              </span>
              <Icon name="chevron" />
            </button>
          </div>
          <div className="panel">
            <h2>Activity history</h2>
            {activity.map((event, i) => (
              <div className="activity-mini" key={`${event.title}-${i}`}>
                <i />
                <span>
                  <b>{event.title}</b>
                  <small>{formatDateTime(event.at)}</small>
                </span>
              </div>
            ))}
          </div>
        </aside>
      </div>
      {modal === "return" && approved && (
        <Modal title="Mark item as returned?" onClose={() => setModal(null)}>
          <div className="modal-item">
            <img src={coverImage(item)} alt="" />
            <span>
              <b>{item.title}</b>
              <small>
                {item.ref} · Approved claim {approved.ref}
              </small>
            </span>
          </div>
          <p>
            This will close the listing and prevent any new claims. This action will be recorded in
            the audit log.
          </p>
          <FormField label="Return note (optional)">
            <textarea
              className="short"
              maxLength={limits.shortNote}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add a handover note"
            />
          </FormField>
          {returned.isError && <Banner tone="error">{errorMessage(returned.error)}</Banner>}
          <div className="modal-actions">
            <button className="btn btn-secondary" onClick={() => setModal(null)}>
              Cancel
            </button>
            <button
              className="btn btn-primary"
              disabled={returned.isPending}
              onClick={() => returned.mutate()}
            >
              {returned.isPending ? "Saving…" : "Mark as Returned"}
            </button>
          </div>
        </Modal>
      )}
      {modal === "close" && (
        <Modal title="Close this listing?" onClose={() => setModal(null)}>
          <div className="modal-item">
            <img src={coverImage(item)} alt="" />
            <span>
              <b>{item.title}</b>
              <small>{item.ref}</small>
            </span>
          </div>
          <p>
            The listing will no longer be visible to anyone
            {found && ", and any claims still open will be rejected"}. This can't be undone.
          </p>
          {close.isError && <Banner tone="error">{errorMessage(close.error)}</Banner>}
          <div className="modal-actions">
            <button className="btn btn-secondary" onClick={() => setModal(null)}>
              Keep listing
            </button>
            <button
              className="btn btn-primary"
              disabled={close.isPending}
              onClick={() => close.mutate()}
            >
              {close.isPending ? "Closing…" : "Close listing"}
            </button>
          </div>
        </Modal>
      )}
    </Page>
  );
}
