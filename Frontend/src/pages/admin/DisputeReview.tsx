import { useState } from "react";
import { AdminShell } from "../../components/AdminShell";
import { FormField } from "../../components/FormField";
import { Icon } from "../../components/Icon";
import { Modal } from "../../components/Modal";
import { StatusBadge } from "../../components/StatusBadge";
import { items } from "../../mocks/data";

export function DisputeReview() {
  const [modal, setModal] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <AdminShell
      route="dispute"
      title="Dispute Review"
      subtitle="Review the full claim record and document a fair, auditable decision."
    >
      {done && (
        <div className="success-banner">
          <Icon name="check" />
          <p>
            <b>Decision recorded.</b> Both parties have been notified and the audit log has been
            updated.
          </p>
        </div>
      )}
      <div className="dispute-banner">
        <Icon name="alert" />
        <div>
          <b>Escalated claim · CLM-10472</b>
          <p>Finder rejected the claim; the claimant requested administrator review.</p>
        </div>
        <StatusBadge status="Disputed" />
      </div>
      <div className="review-layout admin-review">
        <div>
          <div className="panel case-summary">
            <div>
              <small>CLAIM REFERENCE</small>
              <b>CLM-10472</b>
            </div>
            <div>
              <small>LISTING</small>
              <b>FND-24079</b>
            </div>
            <div>
              <small>FINDER</small>
              <b>Nana Boateng</b>
            </div>
            <div>
              <small>CLAIMANT</small>
              <b>Esi Nyarko</b>
            </div>
            <div>
              <small>SUBMITTED</small>
              <b>14 Jun 2025</b>
            </div>
          </div>
          <div className="panel review-item">
            <img src={items[1].image} />
            <div>
              <small>ITEM FND-24079</small>
              <h2>{items[1].title}</h2>
              <p>{items[1].description}</p>
              <span>
                <Icon name="pin" size={15} />
                {items[1].location}
              </span>
            </div>
          </div>
          <div className="layer-card">
            <div className="layer-head">
              <span>1</span>
              <div>
                <small>VERIFICATION PACKAGE</small>
                <h2>Secret answer assessment</h2>
              </div>
            </div>
            <div className="answer-box">
              <small>Claimant response</small>
              <p>
                The left earbud has a tiny silver scratch and the Bluetooth name is “Esi’s Buds”.
              </p>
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
            <div className="evidence">
              <img src={items[1].image} />
              <div>
                <b>purchase-receipt.pdf</b>
                <small>PDF · 1.1 MB</small>
                <button className="btn btn-secondary">View attachment</button>
              </div>
            </div>
          </div>
          <div className="panel">
            <h2>Previous finder decision</h2>
            <div className="error-banner">
              <Icon name="close" />
              <p>
                <b>Rejected on 15 June 2025.</b> “The colour description did not seem exact.”
              </p>
            </div>
            <h3>Dispute reason</h3>
            <p className="claim-text">
              The claimant believes lighting in the listing photo changed the colour and supplied
              the original receipt with a matching serial number.
            </p>
          </div>
        </div>
        <aside className="decision-panel">
          <div className="panel sticky">
            <span className="eyebrow">Administrator decision</span>
            <h2>Resolve dispute</h2>
            <FormField label="Decision">
              <select>
                <option>Approve ownership claim</option>
                <option>Uphold rejection</option>
                <option>Return for additional review</option>
              </select>
            </FormField>
            <FormField label="Internal review notes" required>
              <textarea placeholder="Document the evidence considered and the basis for your decision" />
            </FormField>
            <label className="check-row">
              <input type="checkbox" /> I have reviewed the complete verification package
            </label>
            <button className="btn btn-primary full" onClick={() => setModal(true)}>
              Record Decision
            </button>
            <button className="btn btn-secondary full">Return for Additional Review</button>
          </div>
        </aside>
      </div>
      {modal && (
        <Modal title="Record final decision?" onClose={() => setModal(false)}>
          <p>
            This action will notify both parties and create a permanent audit log entry. The
            decision can only be changed through a new administrative review.
          </p>
          <div className="modal-actions">
            <button className="btn btn-secondary" onClick={() => setModal(false)}>
              Cancel
            </button>
            <button
              className="btn btn-primary"
              onClick={() => {
                setDone(true);
                setModal(false);
              }}
            >
              Confirm Decision
            </button>
          </div>
        </Modal>
      )}
    </AdminShell>
  );
}
