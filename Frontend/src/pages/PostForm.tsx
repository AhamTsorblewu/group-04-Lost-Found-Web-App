import { useState, type FormEvent } from "react";
import { ApiError, errorMessage, toFormData } from "../api/client";
import { updateItem } from "../api/items";
import { FormField } from "../components/FormField";
import { FormSection } from "../components/FormSection";
import { Icon } from "../components/Icon";
import { Page } from "../components/Page";
import { Banner, ErrorState, Loading } from "../components/States";
import { UploadBox } from "../components/UploadBox";
import { useMyItems } from "../hooks/useMyItems";
import { photoUrl, toDateInput } from "../lib/format";
import { getDraft, setDraft } from "../lib/postDraft";
import { go } from "../lib/router";
import { invalidateActivity } from "../lib/queryClient";
import { useConfig } from "../config/AppConfig";
import type { Category, Item, ItemType } from "../types/api";

const WORDS = {
  found: {
    title: "Report a Found Item",
    subtitle: "Help someone get their belongings back. Add a few details about what you found.",
    date: "Date found",
    location: "Location found",
    placeholder: "Describe the item without revealing secret ownership details",
  },
  lost: {
    title: "Report a Lost Item",
    subtitle: "Tell the campus what you lost. A few clear details help others recognise it.",
    date: "Date lost",
    location: "Where you last saw it",
    placeholder: "Describe the item: colour, brand, size and anything that sets it apart",
  },
} as const;

const NOT_STORED = "Not available yet: the system has nowhere to store private notes.";

export function PostForm({
  edit = false,
  itemId = null,
  initialType = null,
}: {
  edit?: boolean;
  itemId?: string | null;
  initialType?: string | null;
}) {
  const mine = useMyItems();
  // Keyed, so moving between "new" and "edit" never carries one form's values into the other
  if (!edit) return <ListingForm key={`new-${initialType ?? ""}`} initialType={initialType} />;

  const item = mine.data?.find((i) => i._id === itemId && i.status !== "removed");
  return item ? (
    <ListingForm key={item._id} edit item={item} initialType={null} />
  ) : (
    <Page route="edit" title="Edit Listing">
      {mine.isError ? (
        <ErrorState error={mine.error} onRetry={() => mine.refetch()} />
      ) : mine.isPending ? (
        <Loading />
      ) : (
        <ErrorState
          message={"This listing doesn't exist or isn't yours to edit."}
          onRetry={() => go("posted")}
        />
      )}
    </Page>
  );
}

function ListingForm({
  edit = false,
  item,
  initialType,
}: {
  edit?: boolean;
  item?: Item;
  initialType: string | null;
}) {
  // Coming back from the preview keeps what was typed
  const draft = edit ? null : getDraft();
  const [type, setType] = useState<ItemType>(
    item?.type ?? draft?.type ?? (initialType === "lost" ? "lost" : "found"),
  );
  const [values, setValues] = useState({
    title: item?.title ?? draft?.title ?? "",
    category: (item?.category ?? draft?.category ?? "") as Category | "",
    date: item ? toDateInput(item.date) : (draft?.date ?? ""),
    location: item?.location ?? draft?.location ?? "",
    description: item?.description ?? draft?.description ?? "",
    question: item?.verificationQuestion ?? draft?.question ?? "",
    answer: draft?.answer ?? "",
  });
  const [kept, setKept] = useState<string[]>(item?.images ?? []);
  const [files, setFiles] = useState<File[]>(draft?.files ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const { categories, limits, uploads } = useConfig();
  const words = WORDS[type];
  const found = type === "found";
  const fieldErrors = error instanceof ApiError ? error.fields : {};
  const set = (key: keyof typeof values) => (e: { target: { value: string } }) =>
    setValues({ ...values, [key]: e.target.value });
  // The server rejects dates in the future, by UTC calendar day
  const today = new Date().toISOString().slice(0, 10);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!edit) {
      setDraft({ ...values, type, files });
      go("preview");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const body = toFormData(
        {
          title: values.title,
          category: values.category,
          date: values.date,
          location: values.location,
          description: values.description,
          // Only found items have these. A blank answer leaves the stored one untouched:
          // the current answer is never sent to the browser, so there is nothing to prefill.
          ...(found
            ? {
                verificationQuestion: values.question,
                verificationAnswer: values.answer.trim() ? values.answer : undefined,
              }
            : {}),
          images: JSON.stringify(kept),
        },
        { photos: files },
      );
      await updateItem(item!._id, body);
      await invalidateActivity();
      go("manage", { id: item!._id });
    } catch (failure) {
      setError(failure);
      setBusy(false);
    }
  };

  return (
    <Page
      route={edit ? "edit" : "post"}
      title={edit ? "Edit Listing" : words.title}
      subtitle={
        edit
          ? "Update the public listing and secure verification settings."
          : words.subtitle
      }
    >
      <div className="form-layout">
        <form className="form-card" onSubmit={submit}>
          {!edit && (
            <div className="tabs form-tabs" role="tablist" aria-label="What are you reporting?">
              {(["found", "lost"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={type === t}
                  className={type === t ? "active" : ""}
                  onClick={() => setType(t)}
                >
                  {t === "found" ? "I found something" : "I lost something"}
                </button>
              ))}
            </div>
          )}
          {error !== null && !Object.keys(fieldErrors).length && (
            <Banner tone="error">{errorMessage(error)}</Banner>
          )}
          <FormSection
            n="1"
            title="Item information"
            text="Add enough public detail to make the item discoverable, without giving ownership clues away."
          >
            <div className="two-fields">
              <FormField label="Item name" required error={fieldErrors.title}>
                <input
                  required
                  maxLength={limits.itemTitle}
                  value={values.title}
                  onChange={set("title")}
                  placeholder="e.g. Black HP laptop"
                />
              </FormField>
              <FormField label="Category" required error={fieldErrors.category}>
                <select required value={values.category} onChange={set("category")}>
                  <option value="" disabled>
                    Select category
                  </option>
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </FormField>
              <FormField label={words.date} required error={fieldErrors.date}>
                <input
                  type="date"
                  required
                  max={today}
                  value={values.date}
                  onChange={set("date")}
                />
              </FormField>
              <FormField label={words.location} required error={fieldErrors.location}>
                <input
                  required
                  maxLength={limits.itemLocation}
                  value={values.location}
                  onChange={set("location")}
                  placeholder="Building or campus area"
                />
              </FormField>
            </div>
            <FormField label="Public description" required error={fieldErrors.description}>
              <textarea
                required
                maxLength={limits.itemDescription}
                value={values.description}
                onChange={set("description")}
                placeholder={words.placeholder}
              />
            </FormField>
            <FormField label="Distinguishing details (private)" hint={NOT_STORED}>
              <textarea className="short" disabled placeholder="Not available yet" />
            </FormField>
          </FormSection>
          <FormSection
            n="2"
            title="Item photos"
            text="Add up to five clear photos. Avoid displaying personal information."
          >
            <UploadBox
              label={edit ? "Add more images" : "Add item photos"}
              files={files}
              onChange={setFiles}
              kind="photo"
              max={uploads.maxPhotos - kept.length}
            />
            {kept.map((src, i) => (
              <div className="existing-image" key={src}>
                <img src={photoUrl(src)} alt="" />
                <span>{i === 0 ? "Current cover photo" : `Current photo ${i + 1}`}</span>
                <button
                  type="button"
                  aria-label={`Remove current photo ${i + 1}`}
                  onClick={() => setKept(kept.filter((u) => u !== src))}
                >
                  <Icon name="close" size={16} />
                </button>
              </div>
            ))}
          </FormSection>
          {found && (
            <FormSection
              n="3"
              title="Claim verification setup"
              text="Create a question only the true owner should be able to answer. The answer stays private."
            >
              <div className="secure-section">
                <FormField
                  label="Secret question"
                  required
                  error={fieldErrors.verificationQuestion}
                >
                  <input
                    required
                    maxLength={limits.verificationQuestion}
                    value={values.question}
                    onChange={set("question")}
                    placeholder="e.g. What is engraved on the back?"
                  />
                </FormField>
                <FormField
                  label="Expected answer"
                  required={!edit}
                  error={fieldErrors.verificationAnswer}
                  hint={
                    edit
                      ? "Leave blank to keep the current answer. It is never shown, so type a new one only to change it."
                      : "Encrypted and never shown on the public listing."
                  }
                >
                  <input
                    type="password"
                    autoComplete="new-password"
                    required={!edit}
                    maxLength={limits.verificationAnswer}
                    value={values.answer}
                    onChange={set("answer")}
                    placeholder={edit ? "Unchanged" : "Enter the expected answer"}
                  />
                </FormField>
              </div>
            </FormSection>
          )}
          <FormSection
            n={found ? "4" : "3"}
            title="Additional information"
            text="Internal notes for your own reference aren’t available yet."
          >
            <FormField label="Private notes (optional)" hint={NOT_STORED}>
              <textarea className="short" disabled placeholder="Not available yet" />
            </FormField>
          </FormSection>
          <div className="form-actions spread">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => (edit ? go("manage", { id: item!._id }) : go("home"))}
            >
              Cancel
            </button>
            <div>
              {!edit && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled
                  title="Drafts aren't saved yet"
                >
                  Save Draft
                </button>
              )}
              <button className="btn btn-primary" disabled={busy}>
                {edit ? (busy ? "Saving…" : "Save Changes") : "Preview Listing"}{" "}
                <Icon name="arrow" size={16} />
              </button>
            </div>
          </div>
        </form>
        <aside className="help-card">
          <Icon name="eye" size={28} />
          <h3>Public vs private</h3>
          <p>
            Public details help students find the listing. Keep specific identifying features and
            the expected answer private.
          </p>
          <hr />
          <small>Estimated completion time</small>
          <b>Less than 2 minutes</b>
        </aside>
      </div>
    </Page>
  );
}
