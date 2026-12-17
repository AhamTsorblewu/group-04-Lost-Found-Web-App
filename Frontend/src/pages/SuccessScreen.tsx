import { Icon } from "../components/Icon";
import { Page } from "../components/Page";
import { StatusBadge } from "../components/StatusBadge";
import { go } from "../lib/router";
import { items } from "../mocks/data";

export function SuccessScreen({ type = "claim" }: { type?: "claim" | "post" }) {
  const isClaim = type === "claim";
  return (
    <Page route={isClaim ? "claim-success" : "post-success"}>
      <div className="success-wrap">
        <div className="success-card">
          <span className="success-hero">
            <Icon name="check" size={34} />
          </span>
          <span className="eyebrow">{isClaim ? "Claim submitted" : "Listing published"}</span>
          <h1>{isClaim ? "Your claim has been submitted!" : "Your item has been posted!"}</h1>
          <p>
            {isClaim
              ? "Your claim has been sent to the finder for review. You’ll receive a notification when there is an update."
              : "Verified students can now discover the listing and submit ownership claims."}
          </p>
          <div className="confirmation-item">
            <img src={items[0].image} alt="" />
            <div>
              <small>{isClaim ? "Claim reference" : "Listing reference"}</small>
              <b>{isClaim ? "CLM-10528" : "FND-24081"}</b>
              <h3>{items[0].title}</h3>
              <span>18 June 2025</span>
            </div>
            <StatusBadge status={isClaim ? "Pending Review" : "Active"} />
          </div>
          <div className="success-actions">
            <button
              className="btn btn-primary"
              onClick={() => (isClaim ? go("claim-detail", { ref: "CLM-10528" }) : go("manage"))}
            >
              {isClaim ? "View Claim" : "View My Listing"}
            </button>
            <button className="btn btn-secondary" onClick={() => go(isClaim ? "browse" : "post")}>
              {isClaim ? "Browse Other Items" : "Post Another Item"}
            </button>
          </div>
          <button className="text-link" onClick={() => go("home")}>
            Return to home
          </button>
        </div>
      </div>
    </Page>
  );
}
