import { useQuery } from "@tanstack/react-query";
import { getItem } from "../api/items";
import { Icon } from "../components/Icon";
import { Page } from "../components/Page";
import { ErrorState, Loading } from "../components/States";
import { StatusBadge } from "../components/StatusBadge";
import { coverImage, formatDate, itemStatusLabel } from "../lib/format";
import { go } from "../lib/router";

export function PostSuccess({ itemId }: { itemId: string | null }) {
  const query = useQuery({
    queryKey: ["item", itemId],
    queryFn: () => getItem(itemId!),
    enabled: Boolean(itemId),
  });
  const item = query.data;
  return (
    <Page route="post-success">
      {!itemId || query.isError ? (
        <ErrorState error={query.error} message={query.error ? undefined : "We couldn't find that listing."} />
      ) : !item ? (
        <Loading />
      ) : (
        <div className="success-wrap">
          <div className="success-card">
            <span className="success-hero">
              <Icon name="check" size={34} />
            </span>
            <span className="eyebrow">Listing published</span>
            <h1>Your item has been posted!</h1>
            <p>
              {item.type === "found"
                ? "Verified students can now discover the listing and submit ownership claims."
                : "Your report is now visible to everyone browsing FindIt UG."}
            </p>
            <div className="confirmation-item">
              <img src={coverImage(item)} alt="" />
              <div>
                <small>Listing reference</small>
                <b>{item.ref}</b>
                <h3>{item.title}</h3>
                <span>{formatDate(item.date)}</span>
              </div>
              <StatusBadge status={itemStatusLabel(item.status)} />
            </div>
            <div className="success-actions">
              <button className="btn btn-primary" onClick={() => go("manage", { id: item._id })}>
                View My Listing
              </button>
              <button
                className="btn btn-secondary"
                onClick={() => go("post", { type: item.type })}
              >
                Post Another Item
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
