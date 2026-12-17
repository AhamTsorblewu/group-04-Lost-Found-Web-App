import { useEffect, useState } from "react";
import { errorMessage, toFormData } from "../api/client";
import { createItem } from "../api/items";
import { Icon } from "../components/Icon";
import { Page } from "../components/Page";
import { Banner } from "../components/States";
import { StatusBadge } from "../components/StatusBadge";
import { formatDate, itemTypeLabel, NO_PHOTO } from "../lib/format";
import { clearDraft, getDraft } from "../lib/postDraft";
import { invalidateActivity } from "../lib/queryClient";
import { go } from "../lib/router";
import { sendToVerification } from "../lib/verification";

export function Preview() {
  const draft = getDraft();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Created and released in the effect, so React's development re-run can't leave dead URLs
  const [photos, setPhotos] = useState<string[]>([]);
  useEffect(() => {
    const urls = draft?.files.map((file) => URL.createObjectURL(file)) ?? [];
    setPhotos(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [draft]);

  // A reload clears the in-memory draft: start again rather than show an empty preview
  useEffect(() => {
    if (!draft) go("post");
  }, [draft]);
  if (!draft) return null;

  const found = draft.type === "found";
  const publish = async () => {
    setBusy(true);
    setError("");
    try {
      const item = await createItem(
        toFormData(
          {
            type: draft.type,
            title: draft.title,
            category: draft.category,
            date: draft.date,
            location: draft.location,
            description: draft.description,
            ...(found
              ? { verificationQuestion: draft.question, verificationAnswer: draft.answer }
              : {}),
          },
          { photos: draft.files },
        ),
      );
      clearDraft();
      await invalidateActivity();
      go("post-success", { id: item._id });
    } catch (failure) {
      setBusy(false);
      if (!sendToVerification(failure)) setError(errorMessage(failure));
    }
  };

  return (
    <Page
      route="preview"
      title="Preview your listing"
      subtitle="Check how your item will appear before publishing."
    >
      <div className="warning-banner">
        <Icon name="eye" />
        <p>
          <b>Preview mode.</b> Your listing is not public yet.{" "}
          {found && "Secret verification answers are never shown here."}
        </p>
      </div>
      {error && <Banner tone="error">{error}</Banner>}
      <div className="detail-layout preview-detail">
        <div className="gallery">
          <div className="main-photo">
            <img src={photos[0] ?? NO_PHOTO} alt={draft.title} />
          </div>
          {photos.length > 1 && (
            <div className="thumbs">
              {photos.map((src) => (
                <button key={src} type="button" tabIndex={-1}>
                  <img src={src} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="detail-copy">
          <div className="detail-kicker">
            <span>{draft.category}</span>
            <StatusBadge status={itemTypeLabel(draft.type)} />
          </div>
          <h1>{draft.title}</h1>
          <p className="lead">{draft.description}</p>
          <dl>
            <div>
              <dt>
                <Icon name="pin" />
                {found ? "Found at" : "Last seen at"}
              </dt>
              <dd>{draft.location}</dd>
            </div>
            <div>
              <dt>
                <Icon name="calendar" />
                {found ? "Date found" : "Date lost"}
              </dt>
              <dd>{formatDate(draft.date)}</dd>
            </div>
          </dl>
          <div className="privacy-note">
            <Icon name="lock" />
            <p>
              {found
                ? "The secret question will only be shown inside the claim form. Your expected answer remains protected."
                : "Your contact details are not shown on the listing."}
            </p>
          </div>
          <div className="preview-actions">
            <button className="btn btn-secondary" onClick={() => go("post")} disabled={busy}>
              Edit Details
            </button>
            <button className="btn btn-primary" onClick={publish} disabled={busy}>
              {busy ? "Publishing…" : "Publish Item"}
            </button>
          </div>
        </div>
      </div>
    </Page>
  );
}
