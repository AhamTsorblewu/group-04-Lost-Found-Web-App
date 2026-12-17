import { useAuth } from "../auth/AuthProvider";
import { coverImage, formatDate, isOwnItem, itemTypeLabel } from "../lib/format";
import { go } from "../lib/router";
import type { Item } from "../types/api";
import { Icon } from "./Icon";
import { StatusBadge } from "./StatusBadge";

export function ItemCard({
  item,
  compact = false,
}: {
  item: Item;
  compact?: boolean;
}) {
  const { user } = useAuth();
  // You can't claim your own listing
  const canClaim = !isOwnItem(item, user);
  const open = () => go("item", { id: item._id });
  return (
    <article className={`item-card ${compact ? "compact" : ""}`} onClick={open}>
      <div className="item-image">
        <img src={coverImage(item)} alt="" loading="lazy" />
        <StatusBadge status={itemTypeLabel(item.type)} />
      </div>
      <div className="item-content">
        <div className="item-kicker">{item.category}</div>
        <h3>{item.title}</h3>
        {!compact && <p>{item.description}</p>}
        <div className="meta">
          <span>
            <Icon name="pin" size={15} />
            {item.location}
          </span>
          <span>
            <Icon name="calendar" size={15} />
            {formatDate(item.date)}
          </span>
        </div>
        <div className="item-actions">
          <button
            className="text-link"
            onClick={(event) => {
              event.stopPropagation();
              open();
            }}
          >
            View details <Icon name="arrow" size={16} />
          </button>
          {canClaim && item.type === "found" && item.status === "active" && (
            <button
              className="card-claim"
              onClick={(event) => {
                event.stopPropagation();
                go("claim", { id: item._id });
              }}
            >
              Claim Item
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
