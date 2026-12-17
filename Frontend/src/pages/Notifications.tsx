import { Icon } from "../components/Icon";
import { Page } from "../components/Page";
import { go } from "../lib/router";

export function Notifications() {
  const notes = [
    [
      "shield",
      "Claim under review",
      "Kwame has started reviewing your claim for the HP laptop.",
      "8 minutes ago",
      true,
    ],
    [
      "check",
      "Claim approved",
      "Your ownership claim for the silver wristwatch was approved.",
      "Yesterday",
      true,
    ],
    [
      "file",
      "New claim received",
      "Ama Owusu submitted a claim for your black laptop.",
      "Yesterday",
      false,
    ],
    [
      "alert",
      "Dispute update",
      "An administrator has been assigned to claim CLM-10472.",
      "2 days ago",
      false,
    ],
    [
      "check",
      "Item returned",
      "The wristwatch listing has been marked as returned.",
      "4 days ago",
      false,
    ],
  ];
  return (
    <Page
      route="notifications"
      title="Notifications"
      subtitle="Updates about your listings, claims and account."
      action={<button className="btn btn-secondary">Mark all as read</button>}
    >
      <div className="notification-layout">
        <div className="tabs compact-tabs">
          <button className="active">
            All <span>5</span>
          </button>
          <button>
            Unread <span>2</span>
          </button>
          <button>Claims</button>
          <button>Listings</button>
        </div>
        <div className="notification-list">
          {notes.map((n, i) => (
            <article className={n[4] ? "unread" : ""} key={n[1] as string}>
              <span className={`note-icon note-${i}`}>
                <Icon name={n[0] as string} />
              </span>
              <div>
                <h3>{n[1]}</h3>
                <p>{n[2]}</p>
                <small>{n[3]}</small>
              </div>
              {n[4] && <i />}
              <button
                className="btn btn-secondary"
                onClick={() => go(i === 2 ? "review" : "claim-detail")}
              >
                View
              </button>
            </article>
          ))}
        </div>
      </div>
    </Page>
  );
}
