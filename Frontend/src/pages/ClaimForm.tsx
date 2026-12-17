import { useMutation, useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { createClaim, getMyClaims } from "../api/claims";
import { ApiError, errorMessage, toFormData } from "../api/client";
import { getItem } from "../api/items";
import { useAuth } from "../auth/AuthProvider";
import { FormField } from "../components/FormField";
import { FormSection } from "../components/FormSection";
import { Icon } from "../components/Icon";
import { Page } from "../components/Page";
import { Banner, EmptyState, ErrorState, Loading } from "../components/States";
import { UploadBox } from "../components/UploadBox";
import { useConfig } from "../config/AppConfig";
import { joinDetails, MAX_NOTES, maxDetailsLength } from "../lib/claims";
import { coverImage, formatDate, isOwnItem } from "../lib/format";
import { invalidateActivity } from "../lib/queryClient";
import { go } from "../lib/router";

export function ClaimForm({ itemId }: { itemId: string | null }) {
  const { user } = useAuth();
  const { limits } = useConfig();
  const query = useQuery({
    queryKey: ["item", itemId],
    queryFn: () => getItem(itemId!),
    enabled: Boolean(itemId),
  });
  const mine = useQuery({ queryKey: ["claims", "mine"], queryFn: () => getMyClaims() });
  const [answer, setAnswer] = useState("");
  const [details, setDetails] = useState("");
  const [notes, setNotes] = useState("");
  const [files, setFiles] = useState<File[]>([]);

  const submit = useMutation({
    mutationFn: () =>
      createClaim(
        itemId!,
        toFormData(
          { answer: answer.trim(), details: joinDetails(details, notes) },
          { proof: files },
        ),
      ),
    onSuccess: async (claim) => {
      await invalidateActivity();
      go("claim-success", { ref: claim.ref });
    },
  });

  const item = query.data;
  const existing = mine.data?.find((claim) => claim.item?._id === itemId);

  const blocked = (title: string, text: string) => (
    <EmptyState
      icon="alert"
      title={title}
      text={text}
      action={
        <button className="btn btn-secondary" onClick={() => go("browse")}>
          Browse items
        </button>
      }
    />
  );

  if (!item || mine.isPending) {
    return (
      <Page route="claim" title="Claim This Item">
        {query.isError ? (
          query.error instanceof ApiError && [400, 404].includes(query.error.status) ? (
            blocked("Item unavailable", "This listing may have been removed.")
          ) : (
            <ErrorState error={query.error} onRetry={() => query.refetch()} />
          )
        ) : (
          <Loading />
        )}
      </Page>
    );
  }

  const unavailable = isOwnItem(item, user)
    ? blocked("This is your listing", "You can't claim an item you posted.")
    : item.type !== "found"
      ? blocked("This item can't be claimed", "Only found items can be claimed.")
      : item.status !== "active"
        ? blocked("No longer open for claims", "This item has already been claimed or returned.")
        : existing
          ? (
            <EmptyState
              icon="check"
              title="You've already claimed this item"
              text={`Your claim ${existing.ref} is ${existing.status.toLowerCase()}.`}
              action={
                <button
                  className="btn btn-primary"
                  onClick={() => go("claim-detail", { ref: existing.ref })}
                >
                  View your claim
                </button>
              }
            />
          )
          : null;

  if (unavailable) {
    return (
      <Page route="claim" title="Claim This Item">
        {unavailable}
      </Page>
    );
  }

  const fieldErrors = submit.error instanceof ApiError ? submit.error.fields : {};
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    submit.mutate();
  };

  return (
    <Page
      route="claim"
      title="Claim This Item"
      subtitle="Provide the details needed to verify that this item belongs to you."
    >
      <div className="form-layout">
        <form className="form-card" onSubmit={onSubmit}>
          <div className="item-summary">
            <img src={coverImage(item)} alt="" />
            <div>
              <span>Claiming</span>
              <h3>{item.title}</h3>
              <p>
                <Icon name="pin" size={14} />
                {item.location} · {formatDate(item.date)}
              </p>
            </div>
          </div>
          <div className="info-banner">
            <Icon name="shield" />
            <p>
              <b>Three layers protect every handover.</b> Your complete claim package is reviewed by
              the finder. Administrators only step in if a claim is disputed.
            </p>
          </div>
          {submit.isError && !Object.keys(fieldErrors).length && (
            <Banner tone="error">
              <b>We couldn’t submit your claim.</b> {errorMessage(submit.error)}
            </Banner>
          )}
          <FormSection
            n="1"
            title="Secret question"
            text="Answer the question created by the finder. The expected answer is never displayed."
          >
            <div className="question-box">
              <small>Finder’s question</small>
              <b>{item.verificationQuestion ?? "What private detail identifies this item?"}</b>
            </div>
            <FormField label="Your answer" required error={fieldErrors.answer}>
              <input
                required
                maxLength={limits.claimAnswer}
                autoComplete="off"
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="Enter your answer"
              />
            </FormField>
          </FormSection>
          <FormSection
            n="2"
            title="Proof of ownership"
            text="Upload a receipt, serial number, or a photo that connects you to the item."
          >
            <UploadBox label="Add ownership evidence" files={files} onChange={setFiles} />
          </FormSection>
          <FormSection
            n="3"
            title="Specific details"
            text="Tell the finder something only the owner is likely to know."
          >
            <FormField label="Distinguishing features" required error={fieldErrors.details}>
              <textarea
                required
                maxLength={maxDetailsLength(limits.claimDetails)}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Describe details that help identify this item, such as stickers, marks, scratches, contents or other unique characteristics."
              />
            </FormField>
            <FormField label="Additional notes (optional)">
              <textarea
                className="short"
                maxLength={MAX_NOTES}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Anything else that may help the review"
              />
            </FormField>
          </FormSection>
          <div className="privacy-note">
            <Icon name="lock" />
            <p>
              Claims are reviewed by the finder and may be reviewed by an administrator if disputed.
              Your contact information is never public.
            </p>
          </div>
          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => go("item", { id: item._id })}
            >
              Cancel
            </button>
            <button className="btn btn-primary" disabled={submit.isPending}>
              {submit.isPending ? "Submitting…" : "Submit Claim"} <Icon name="arrow" size={17} />
            </button>
          </div>
        </form>
        <aside className="help-card">
          <Icon name="shield" size={28} />
          <h3>Tips for a strong claim</h3>
          <ul>
            <li>Be precise, but don’t guess.</li>
            <li>Include clear, relevant evidence.</li>
            <li>Never upload passwords or financial details.</li>
          </ul>
        </aside>
      </div>
    </Page>
  );
}
