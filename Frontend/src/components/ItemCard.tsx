import { Icon } from "./Icon";
import { StatusBadge } from "./StatusBadge";
import { itemTypeLabel } from "../lib/format";
import { go } from "../lib/router";
import type { Item } from "../types/ui";

export function ItemCard({ item, compact = false }: { item: Item; compact?: boolean }) {
  return (
    <article
      className={`item-card ${compact ? "compact" : ""}`}
      onClick={() => go("item", { id: item.id })}
    >
      <div className="item-image">
        <img src={item.image} alt="" />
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
            {item.date}
          </span>
        </div>
        <div className="item-actions">
          <button
            className="text-link"
            onClick={(event) => {
              event.stopPropagation();
              go("item", { id: item.id });
            }}
          >
            View details <Icon name="arrow" size={16} />
          </button>
          {item.type === "found" && (
            <button
              className="card-claim"
              onClick={(event) => {
                event.stopPropagation();
                go("claim", { id: item.id });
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
