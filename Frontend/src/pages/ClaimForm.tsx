import { useState } from "react";
import { FormField } from "../components/FormField";
import { FormSection } from "../components/FormSection";
import { Icon } from "../components/Icon";
import { Page } from "../components/Page";
import { UploadBox } from "../components/UploadBox";
import { go } from "../lib/router";
import { items } from "../mocks/data";

export function ClaimForm({ itemId }: { itemId: string | null }) {
  const [error, setError] = useState(false);
  const item = items.find((candidate) => candidate.id === itemId) || items[0];
  const questions: Record<string, string> = {
    Electronics: "What private identifying detail or device setting can you verify?",
    "ID Cards": "What programme or identifying detail appears on the card?",
    Bags: "What is inside the smallest compartment?",
    Clothing: "What size and private marking can you identify?",
    Books: "What note or marking appears inside the book?",
    Keys: "What does each key open?",
    Accessories: "What unique mark or engraving does the item have?",
    Other: "What unique feature is not visible in the public listing?",
  };
  return (
    <Page
      route="claim"
      title="Claim This Item"
      subtitle="Provide the details needed to verify that this item belongs to you."
    >
      <div className="form-layout">
        <form
          className="form-card"
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            if (!form.get("answer") || !form.get("details")) setError(true);
            else go("claim-success");
          }}
        >
          <div className="item-summary">
            <img src={item.image} alt="" />
            <div>
              <span>Claiming</span>
              <h3>{item.title}</h3>
              <p>
                <Icon name="pin" size={14} />
                {item.location} · {item.date}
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
          {error && (
            <div className="error-banner">
              <Icon name="alert" />
              <p>
                <b>We couldn’t submit your claim.</b> Answer the secret question and add specific
                item details.
              </p>
            </div>
          )}
          <FormSection
            n="1"
            title="Secret question"
            text="Answer the question created by the finder. The expected answer is never displayed."
          >
            <div className="question-box">
              <small>Finder’s question</small>
              <b>{questions[item.category]}</b>
            </div>
            <FormField label="Your answer" required>
              <input
                name="answer"
                className={error ? "invalid" : ""}
                placeholder="Enter your answer"
              />
            </FormField>
          </FormSection>
          <FormSection
            n="2"
            title="Proof of ownership"
            text="Upload a receipt, serial number, or a photo that connects you to the item."
          >
            <UploadBox label="Add ownership evidence" />
          </FormSection>
          <FormSection
            n="3"
            title="Specific details"
            text="Tell the finder something only the owner is likely to know."
          >
            <FormField label="Distinguishing features" required>
              <textarea
                name="details"
                className={error ? "invalid" : ""}
                placeholder="Describe details that help identify this item, such as stickers, marks, scratches, contents or other unique characteristics."
              />
            </FormField>
            <FormField label="Additional notes (optional)">
              <textarea className="short" placeholder="Anything else that may help the review" />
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
              onClick={() => go("item", { id: item.id })}
            >
              Cancel
            </button>
            <button className="btn btn-primary">
              Submit Claim <Icon name="arrow" size={17} />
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
          <small>Average finder review time</small>
          <b>Under 24 hours</b>
        </aside>
      </div>
    </Page>
  );
}
