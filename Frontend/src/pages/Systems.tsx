import { Icon } from "../components/Icon";
import { Page } from "../components/Page";
import { StatusBadge } from "../components/StatusBadge";

export function Systems() {
  const empty = [
    [
      "search",
      "No items found",
      "Try another search or clear your active filters.",
      "Clear filters",
    ],
    [
      "file",
      "No posted items",
      "When you report a found item, it will appear here.",
      "Post an item",
    ],
    ["shield", "No claims submitted", "You haven’t claimed any items yet.", "Browse items"],
    [
      "bell",
      "You’re all caught up",
      "New claim and listing updates will appear here.",
      "Return home",
    ],
    ["lock", "Permission denied", "You don’t have access to this page.", "Go back"],
    ["alert", "Session expired", "Sign in again to continue securely.", "Sign in"],
  ];
  return (
    <Page
      route="systems"
      title="System states & components"
      subtitle="Shared feedback, loading, empty, error and confirmation patterns."
    >
      <div className="showcase-section">
        <h2>Banners</h2>
        <div className="banner-stack">
          <div className="success-banner">
            <Icon name="check" />
            <p>
              <b>Changes saved.</b> Your listing information is up to date.
            </p>
          </div>
          <div className="info-banner">
            <Icon name="bell" />
            <p>
              <b>Claim under review.</b> You’ll receive a notification when the finder responds.
            </p>
          </div>
          <div className="warning-banner">
            <Icon name="alert" />
            <p>
              <b>Item already returned.</b> This listing no longer accepts new claims.
            </p>
          </div>
          <div className="error-banner">
            <Icon name="close" />
            <p>
              <b>Upload failed.</b> Check your connection and try again.
            </p>
            <button>Retry</button>
          </div>
        </div>
      </div>
      <div className="showcase-section">
        <h2>Empty & error states</h2>
        <div className="state-grid">
          {empty.map((x) => (
            <div className="empty-state" key={x[1]}>
              <span>
                <Icon name={x[0]} size={26} />
              </span>
              <h3>{x[1]}</h3>
              <p>{x[2]}</p>
              <button className="btn btn-secondary">{x[3]}</button>
            </div>
          ))}
        </div>
      </div>
      <div className="showcase-section">
        <h2>Loading states</h2>
        <div className="skeleton-grid">
          {[1, 2, 3].map((i) => (
            <div className="skeleton-card" key={i}>
              <i />
              <span />
              <span />
              <small />
            </div>
          ))}
        </div>
        <div className="upload-progress">
          <span>
            <Icon name="file" />
            <b>ownership-proof.jpg</b>
          </span>
          <div>
            <i />
          </div>
          <em>68%</em>
        </div>
      </div>
      <div className="showcase-section">
        <h2>Status badges</h2>
        <div className="badge-row">
          {[
            "Active",
            "Pending Review",
            "Approved",
            "Rejected",
            "Disputed",
            "Returned",
            "Found",
            "Lost",
          ].map((s) => (
            <StatusBadge key={s} status={s} />
          ))}
        </div>
      </div>
      <div className="showcase-section">
        <h2>Confirmation dialogs</h2>
        <div className="dialog-row">
          <div className="inline-dialog">
            <span>
              <Icon name="alert" />
            </span>
            <h3>Discard unsaved changes?</h3>
            <p>Your edits will not be saved.</p>
            <div>
              <button className="btn btn-secondary">Keep editing</button>
              <button className="btn btn-danger">Discard</button>
            </div>
          </div>
          <div className="inline-dialog">
            <span className="positive">
              <Icon name="check" />
            </span>
            <h3>Action completed</h3>
            <p>The item status has been updated successfully.</p>
            <button className="btn btn-primary">Done</button>
          </div>
        </div>
      </div>
    </Page>
  );
}
