import { Icon } from "../components/Icon";
import { Page } from "../components/Page";
import { StatusBadge } from "../components/StatusBadge";
import { Timeline } from "../components/Timeline";
import { itemTypeLabel } from "../lib/format";
import { go } from "../lib/router";
import { items, claimRows } from "../mocks/data";

export function ClaimDetail({ claimRef }: { claimRef: string | null }) {
  const claim = claimRows.find((candidate) => candidate.ref === claimRef) || claimRows[0];
  const item = items.find((candidate) => candidate.id === claim.itemId) || items[0];
  const statusMessages: Record<string, [string, string]> = {
    Pending: [
      "Awaiting finder review.",
      "Your claim has been submitted and is waiting for the finder to begin reviewing it.",
    ],
    "Under Review": [
      "Review in progress.",
      "The finder is currently reviewing your verification answers and evidence.",
    ],
    Approved: [
      "Claim approved.",
      "Permitted contact details have been released so you can arrange the return.",
    ],
    Rejected: [
      "Claim rejected.",
      "The finder determined that the submitted evidence did not verify ownership.",
    ],
    Disputed: [
      "Claim under dispute review.",
      "This claim has been escalated and may be reviewed by an administrator.",
    ],
  };
  const [statusTitle, statusText] = statusMessages[claim.status] || statusMessages.Pending;
  return (
    <Page route="claim-detail">
      <div className="breadcrumbs">
        <button onClick={() => go("claims")}>My Claims</button>
        <span>/</span>
        <b>{claim.ref}</b>
      </div>
      <div className="claim-heading">
        <div>
          <StatusBadge status={claim.status} />
          <h1>Claim Details</h1>
          <p>
            Claim <b>{claim.ref}</b> for {item.title}
          </p>
        </div>
        <button className="btn btn-secondary" onClick={() => go("item", { id: item.id })}>
          View item listing
        </button>
      </div>
      <div className="detail-columns">
        <div>
          <div className="panel">
            <h2>Claim progress</h2>
            <Timeline status={claim.status} />
            <div
              className={
                claim.status === "Rejected"
                  ? "error-banner"
                  : claim.status === "Approved"
                    ? "success-banner"
                    : claim.status === "Disputed"
                      ? "warning-banner"
                      : "info-banner"
              }
            >
              <Icon
                name={
                  claim.status === "Approved"
                    ? "check"
                    : claim.status === "Rejected" || claim.status === "Disputed"
                      ? "alert"
                      : "bell"
                }
              />
              <p>
                <b>{statusTitle}</b> {statusText}
              </p>
            </div>
          </div>
          <div className="panel">
            <h2>Your verification package</h2>
            {[
              ["1", "Secret question", "Answer submitted securely"],
              ["2", "Proof of ownership", "1 image uploaded"],
              ["3", "Specific details", `${item.category} identifying details submitted securely`],
            ].map((x) => (
              <div className="verification-row" key={x[0]}>
                <span>{x[0]}</span>
                <div>
                  <b>{x[1]}</b>
                  <p>{x[2]}</p>
                </div>
                <Icon name="check" />
              </div>
            ))}
          </div>
        </div>
        <aside>
          <div className="side-item">
            <img src={item.image} />
            <StatusBadge status={itemTypeLabel(item.type)} />
            <h3>{item.title}</h3>
            <p>{item.category}</p>
            <span>
              <Icon name="pin" size={15} />
              {item.location}
            </span>
          </div>
          <div className="info-banner">
            <Icon name="bell" />
            <p>
              <b>{statusTitle}</b> {statusText}
            </p>
          </div>
        </aside>
      </div>
    </Page>
  );
}
