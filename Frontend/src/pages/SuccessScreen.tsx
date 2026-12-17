import { useQuery } from "@tanstack/react-query";
import { getClaim } from "../api/claims";
import { Icon } from "../components/Icon";
import { Page } from "../components/Page";
import { ErrorState, Loading } from "../components/States";
import { StatusBadge } from "../components/StatusBadge";
import { coverImage, formatDate } from "../lib/format";
import { go } from "../lib/router";

export function SuccessScreen({ claimRef }: { claimRef: string | null }) {
  const query = useQuery({
    queryKey: ["claim", claimRef],
    queryFn: () => getClaim(claimRef!),
    enabled: Boolean(claimRef),
  });
  const claim = query.data;
  return (
    <Page route="claim-success">
      {!claimRef || query.isError ? (
        <ErrorState
          error={query.error} message={query.error ? undefined : "We couldn't find that claim."}
          onRetry={claimRef ? () => query.refetch() : undefined}
        />
      ) : !claim ? (
        <Loading />
      ) : (
        <div className="success-wrap">
          <div className="success-card">
            <span className="success-hero">
              <Icon name="check" size={34} />
            </span>
            <span className="eyebrow">Claim submitted</span>
            <h1>Your claim has been submitted!</h1>
            <p>
              Your claim has been sent to the finder for review. You’ll receive a notification when
              there is an update.
            </p>
            <div className="confirmation-item">
              <img src={coverImage(claim.item)} alt="" />
              <div>
                <small>Claim reference</small>
                <b>{claim.ref}</b>
                <h3>{claim.item?.title ?? "Removed listing"}</h3>
                <span>{formatDate(claim.createdAt)}</span>
              </div>
              <StatusBadge status={claim.status} />
            </div>
            <div className="success-actions">
              <button
                className="btn btn-primary"
                onClick={() => go("claim-detail", { ref: claim.ref })}
              >
                View Claim
              </button>
              <button className="btn btn-secondary" onClick={() => go("browse")}>
                Browse Other Items
              </button>
            </div>
            <button className="text-link" onClick={() => go("home")}>
              Return to home
            </button>
          </div>
        </div>
      )}
    </Page>
  );
}
