import { useState } from "react";
import { FormField } from "../components/FormField";
import { Icon } from "../components/Icon";
import { Modal } from "../components/Modal";
import { Page } from "../components/Page";
import { StatusBadge } from "../components/StatusBadge";
import { go } from "../lib/router";
import { items, claimRows } from "../mocks/data";

export function ManageListing() {
  const [returned, setReturned] = useState(false);
  const [modal, setModal] = useState(false);
  return (
    <Page route="manage">
      <div className="breadcrumbs">
        <button onClick={() => go("posted")}>My Posted Items</button>
        <span>/</span>
        <b>FND-24081</b>
      </div>
      <div className="claim-heading">
        <div>
          <StatusBadge status={returned ? "Returned" : "Active"} />
          <h1>{items[0].title}</h1>
          <p>Listing FND-24081 · Posted 18 June 2025</p>
        </div>
        <div className="action-row">
          <button className="btn btn-secondary" onClick={() => go("edit")}>
            Edit Listing
          </button>
          <button className="btn btn-primary" onClick={() => go("received")}>
            View Claims <span className="count">3</span>
          </button>
        </div>
      </div>
      {returned && (
        <div className="success-banner">
          <Icon name="check" />
          <p>
            <b>Item marked as returned.</b> This listing is closed and no longer accepts claims.
          </p>
        </div>
      )}
      <div className="detail-columns manage-columns">
        <div>
          <div className="panel listing-panel">
            <img src={items[0].image} />
            <div className="listing-details">
              <h2>Listing details</h2>
              <p>{items[0].description}</p>
              <dl>
                <div>
                  <dt>Category</dt>
                  <dd>Electronics</dd>
                </div>
                <div>
                  <dt>Found at</dt>
                  <dd>{items[0].location}</dd>
                </div>
                <div>
                  <dt>Date found</dt>
                  <dd>18 June 2025</dd>
                </div>
                <div>
                  <dt>Claims received</dt>
                  <dd>3</dd>
                </div>
              </dl>
            </div>
          </div>
          <div className="panel">
            <div className="section-head">
              <h2>Associated claims</h2>
              <button className="text-link" onClick={() => go("received")}>
                View all
              </button>
            </div>
            {claimRows.slice(0, 2).map((r) => (
              <div className="mini-claim" key={r.ref}>
                <span className="avatar">
                  {r.person
                    .split(" ")
                    .map((x) => x[0])
                    .join("")}
                </span>
                <div>
                  <b>{r.person}</b>
                  <small>
                    {r.ref} · {r.date}
                  </small>
                </div>
                <StatusBadge status={r.status} />
                <button onClick={() => go("review")}>
                  <Icon name="chevron" />
                </button>
              </div>
            ))}
          </div>
        </div>
        <aside>
          <div className="panel">
            <h2>Listing actions</h2>
            <button className="action-option" onClick={() => go("edit")}>
              <Icon name="file" />
              <span>
                <b>Edit listing</b>
                <small>Update public item details</small>
              </span>
              <Icon name="chevron" />
            </button>
            <button
              className="action-option success"
              onClick={() => setModal(true)}
              disabled={returned}
            >
              <Icon name="check" />
              <span>
                <b>Mark as returned</b>
                <small>Close this listing after handover</small>
              </span>
              <Icon name="chevron" />
            </button>
            <button className="action-option danger">
              <Icon name="close" />
              <span>
                <b>Close listing</b>
                <small>Stop accepting new claims</small>
              </span>
              <Icon name="chevron" />
            </button>
          </div>
          <div className="panel">
            <h2>Activity history</h2>
            <div className="activity-mini">
              <i />
              <span>
                <b>New claim received</b>
                <small>Today, 10:42 AM</small>
              </span>
            </div>
            <div className="activity-mini">
              <i />
              <span>
                <b>Listing published</b>
                <small>18 Jun, 9:12 AM</small>
              </span>
            </div>
          </div>
        </aside>
      </div>
      {modal && (
        <Modal title="Mark item as returned?" onClose={() => setModal(false)}>
          <div className="modal-item">
            <img src={items[0].image} />
            <span>
              <b>{items[0].title}</b>
              <small>FND-24081 · Approved claim CLM-10528</small>
            </span>
          </div>
          <p>
            This will close the listing and prevent any new claims. This action will be recorded in
            the audit log.
          </p>
          <FormField label="Return note (optional)">
            <textarea className="short" placeholder="Add a private handover note" />
          </FormField>
          <div className="modal-actions">
            <button className="btn btn-secondary" onClick={() => setModal(false)}>
              Cancel
            </button>
            <button
              className="btn btn-primary"
              onClick={() => {
                setReturned(true);
                setModal(false);
              }}
            >
              Mark as Returned
            </button>
          </div>
        </Modal>
      )}
    </Page>
  );
}
