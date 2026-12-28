import { actionLabel } from "../lib/admin";
import { coverImage, formatDate, formatDateTime, itemStatusLabel } from "../lib/format";
import { go } from "../lib/router";
import type { AuditEntry, Claim, Item } from "../types/api";
import { Icon } from "./Icon";
import { StatusBadge } from "./StatusBadge";

const posterName = (item: Item) =>
  typeof item.postedBy === "string" ? "—" : (item.postedBy.name ?? "—");

export function ItemsTable({
  items,
  onRemove,
  compact,
}: {
  items: Item[];
  /** the overview's short version: no status or actions */
  compact?: boolean;
  /** shown for listings that can still be removed */
  onRemove?: (item: Item) => void;
}) {
  return (
    <div className="responsive-table">
      <table>
        <thead>
          <tr>
            <th>Item</th>
            <th>Reference</th>
            <th>Posted by</th>
            <th>Location</th>
            <th>Date</th>
            {!compact && (
              <>
                <th>Status</th>
                <th></th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item._id}>
              <td>
                <div className="table-item">
                  <img src={coverImage(item)} alt="" />
                  <span>
                    <b>{item.title}</b>
                    <small>{item.category}</small>
                  </span>
                </div>
              </td>
              <td>{item.ref}</td>
              <td>{posterName(item)}</td>
              <td>{item.location}</td>
              <td>{formatDate(item.date)}</td>
              {!compact && (
                <>
                  <td>
                    <StatusBadge status={itemStatusLabel(item.status)} />
                  </td>
                  <td>
                    <div className="table-actions">
                      {item.status !== "removed" && (
                        <button
                          className="table-action"
                          onClick={() => go("item", { id: item._id })}
                        >
                          View <Icon name="chevron" size={15} />
                        </button>
                      )}
                      {onRemove && (item.status === "active" || item.status === "claimed") && (
                        <button
                          className="table-action danger-action"
                          aria-label={`Remove ${item.ref}`}
                          onClick={() => onRemove(item)}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ClaimsTable({ claims }: { claims: Claim[] }) {
  return (
    <div className="responsive-table">
      <table>
        <thead>
          <tr>
            <th>Claim</th>
            <th>Associated item</th>
            <th>Claimant</th>
            <th>Finder</th>
            <th>Submitted</th>
            <th>Status</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {claims.map((claim) => (
            <tr key={claim.ref}>
              <td>
                <b>{claim.ref}</b>
              </td>
              <td>
                <div className="table-item">
                  <img src={coverImage(claim.item)} alt="" />
                  <b>{claim.item?.title ?? "Removed listing"}</b>
                </div>
              </td>
              <td>{claim.claimant?.name ?? "Former user"}</td>
              <td>{claim.finder?.name ?? "Former user"}</td>
              <td>{formatDate(claim.createdAt)}</td>
              <td>
                <StatusBadge status={claim.status} />
              </td>
              <td>
                <button
                  className="table-action"
                  onClick={() =>
                    go(claim.status === "Disputed" ? "dispute" : "review", { ref: claim.ref })
                  }
                >
                  Review <Icon name="chevron" size={15} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AuditTable({ entries }: { entries: AuditEntry[] }) {
  return (
    <div className="responsive-table">
      <table>
        <thead>
          <tr>
            <th>Event</th>
            <th>User</th>
            <th>Reference</th>
            <th>Date & time</th>
            <th>Details</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr key={entry._id}>
              <td>
                <b>{actionLabel(entry.action)}</b>
              </td>
              <td>{entry.actor?.name ?? "System"}</td>
              <td>{entry.targetRef ?? "—"}</td>
              <td>{formatDateTime(entry.at)}</td>
              <td>{entry.note || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
