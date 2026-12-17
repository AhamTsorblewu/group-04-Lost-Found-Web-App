import { useState } from "react";
import { FormField } from "../components/FormField";
import { Icon } from "../components/Icon";
import { Modal } from "../components/Modal";
import { Page } from "../components/Page";
import { StatusBadge } from "../components/StatusBadge";
import { go } from "../lib/router";
import { items } from "../mocks/data";

export function ReviewClaim() {
  const [modal, setModal] = useState<"approve" | "reject" | "dispute" | null>(null);
  const [decision, setDecision] = useState<string | null>(null);
  if (decision)
    return (
      <Page route="review">
        <div className="success-wrap">
          <div className="success-card">
            <span className={`success-hero ${decision === "Rejected" ? "reject" : ""}`}>
              <Icon name={decision === "Rejected" ? "close" : "check"} size={34} />
            </span>
            <span className="eyebrow">Decision recorded</span>
            <h1>Claim {decision}</h1>
            <p>
              The claimant has been notified.{" "}
              {decision === "Approved"
                ? "Permitted contact details are now available to both parties."
                : "Your review note is included with the decision."}
            </p>
            <div className="confirmation-item">
              <img src={items[0].image} />
              <div>
                <small>CLM-10528</small>
                <h3>{items[0].title}</h3>
                <span>Ama Owusu</span>
              </div>
              <StatusBadge status={decision} />
            </div>
            <button className="btn btn-primary" onClick={() => go("received")}>
              Return to Claims
            </button>
          </div>
        </div>
      </Page>
    );
  return (
    <Page route="review">
      <div className="breadcrumbs">
        <button onClick={() => go("received")}>Claims Received</button>
        <span>/</span>
        <b>CLM-10528</b>
      </div>
      <div className="claim-heading">
        <div>
          <StatusBadge status="Pending Review" />
          <h1>Review Claim</h1>
          <p>Submitted by Ama Owusu · 18 June 2025 at 10:42 AM</p>
        </div>
        <div className="secure-view">
          <Icon name="shield" /> Authorised finder view
        </div>
      </div>
      <div className="review-layout">
        <div>
          <div className="panel review-item">
            <img src={items[0].image} />
            <div>
              <small>ITEM FND-24081</small>
              <h2>{items[0].title}</h2>
              <p>{items[0].description}</p>
              <span>
                <Icon name="pin" size={15} />
                {items[0].location}
              </span>
            </div>
          </div>
          <div className="layer-card">
            <div className="layer-head">
              <span>1</span>
              <div>
                <small>VERIFICATION LAYER 1</small>
                <h2>Secret question</h2>
              </div>
              <StatusBadge status="Pending Review" />
            </div>
            <div className="question-box">
              <small>Question you created</small>
              <b>What sticker is placed beside the laptop’s trackpad?</b>
            </div>
            <div className="answer-box">
              <small>Claimant’s answer</small>
              <p>
                There is a small faded NASA astronaut sticker just below the keyboard, to the right
                of the trackpad.
              </p>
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
            <div className="evidence">
              <img src="https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80" />
              <div>
                <b>ownership-photo.jpg</b>
                <small>JPG · 2.4 MB</small>
                <button className="btn btn-secondary">
                  <Icon name="eye" size={16} /> View attachment
                </button>
              </div>
            </div>
          </div>
          <div className="layer-card">
            <div className="layer-head">
              <span>3</span>
              <div>
                <small>VERIFICATION LAYER 3</small>
                <h2>Specific details</h2>
              </div>
            </div>
            <p className="claim-text">
              The laptop has a small dent on the rear-left corner and a purple fabric lining inside
              the sleeve. The user profile photo is a yellow flower. The charger has white tape near
              the connector.
            </p>
            <div className="answer-box">
              <small>Additional note</small>
              <p>
                I can also provide the serial number from my original purchase receipt if needed.
              </p>
            </div>
          </div>
        </div>
        <aside className="decision-panel">
          <div className="panel sticky">
            <h2>Make a decision</h2>
            <p>
              Review all three verification layers before deciding. Every action is audit-logged.
            </p>
            <FormField label="Review note (optional)">
              <textarea className="short" placeholder="Add context for your decision" />
            </FormField>
            <button className="btn btn-success full" onClick={() => setModal("approve")}>
              <Icon name="check" /> Approve Claim
            </button>
            <button className="btn btn-danger-outline full" onClick={() => setModal("reject")}>
              <Icon name="close" /> Reject Claim
            </button>
            <button className="btn btn-secondary full" onClick={() => setModal("dispute")}>
              <Icon name="alert" /> Flag for Admin Review
            </button>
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
                : "Flag for admin review?"
          }
          onClose={() => setModal(null)}
        >
          <div className="modal-item">
            <span className="avatar">AO</span>
            <span>
              <b>Ama Owusu</b>
              <small>CLM-10528 · {items[0].title}</small>
            </span>
          </div>
          <p>
            {modal === "approve"
              ? "Approval releases permitted contact information so both students can arrange the return."
              : modal === "reject"
                ? "The claimant will be notified of your decision. You may add a brief reason."
                : "An administrator will review the full verification package and your notes."}
          </p>
          {modal === "reject" && (
            <FormField label="Rejection note (optional)">
              <textarea className="short" />
            </FormField>
          )}
          <div className="modal-actions">
            <button className="btn btn-secondary" onClick={() => setModal(null)}>
              Cancel
            </button>
            <button
              className={modal === "reject" ? "btn btn-danger" : "btn btn-primary"}
              onClick={() => {
                setDecision(
                  modal === "approve" ? "Approved" : modal === "reject" ? "Rejected" : "Disputed",
                );
                setModal(null);
              }}
            >
              Confirm{" "}
              {modal === "approve" ? "Approval" : modal === "reject" ? "Rejection" : "Escalation"}
            </button>
          </div>
        </Modal>
      )}
    </Page>
  );
}
