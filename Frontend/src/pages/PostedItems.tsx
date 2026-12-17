import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { getReceivedClaims } from "../api/claims";
import { EmptyState, ErrorState, Loading } from "../components/States";
import { Icon } from "../components/Icon";
import { Page } from "../components/Page";
import { useConfig } from "../config/AppConfig";
import { Stat } from "../components/Stat";
import { StatusBadge } from "../components/StatusBadge";
import { useMyItems } from "../hooks/useMyItems";
import { coverImage, formatDate, itemStatusLabel, itemTypeLabel } from "../lib/format";
import { go } from "../lib/router";
import type { ItemStatus } from "../types/api";

export function PostedItems() {
  const { itemStatuses } = useConfig();
  const mine = useMyItems();
  const claims = useQuery({ queryKey: ["claims", "received"], queryFn: () => getReceivedClaims() });
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ItemStatus | "">("");
  const [newestFirst, setNewestFirst] = useState(true);

  const claimsPerItem = useMemo(() => {
    const counts = new Map<string, number>();
    for (const claim of claims.data ?? []) {
      if (claim.item) counts.set(claim.item._id, (counts.get(claim.item._id) ?? 0) + 1);
    }
    return counts;
  }, [claims.data]);

  const all = mine.data ?? [];
  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const list = all.filter(
      (item) =>
        (!status || item.status === status) &&
        (!needle ||
          [item.title, item.ref, item.location, item.category].some((text) =>
            text.toLowerCase().includes(needle),
          )),
    );
    // The API returns newest first
    return newestFirst ? list : [...list].reverse();
  }, [all, search, status, newestFirst]);

  const count = (s: ItemStatus) => all.filter((i) => i.status === s).length;

  return (
    <Page
      route="posted"
      title="My Posted Items"
      subtitle="Manage your listings and review incoming claims."
      action={
        <div className="action-row">
          <button className="btn btn-secondary" onClick={() => go("post", { type: "lost" })}>
            <Icon name="plus" size={17} /> Report a Lost Item
          </button>
          <button className="btn btn-primary" onClick={() => go("post")}>
            <Icon name="plus" size={17} /> Post a Found Item
          </button>
        </div>
      }
    >
      {mine.isError ? (
        <ErrorState error={mine.error} onRetry={() => mine.refetch()} />
      ) : mine.isPending ? (
        <Loading label="Loading your listings…" />
      ) : (
        <>
          <div className="stats-grid">
            <Stat label="Total Posted" value={String(all.length)} note="All time" tone="plum" />
            <Stat label="Active Listings" value={String(count("active"))} />
            <Stat
              label="Claims Received"
              value={claims.data ? String(claims.data.length) : "–"}
            />
            <Stat label="Items Returned" value={String(count("returned"))} />
          </div>
          <div className="table-card posted-table">
            <div className="table-tools">
              <div className="mini-search">
                <Icon name="search" />
                <input
                  placeholder="Search your listings"
                  aria-label="Search your listings"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div>
                <select
                  aria-label="Filter by status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ItemStatus | "")}
                >
                  <option value="">All statuses</option>
                  {itemStatuses.map((s) => (
                    <option key={s} value={s}>
                      {itemStatusLabel(s)}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Sort order"
                  value={newestFirst ? "newest" : "oldest"}
                  onChange={(e) => setNewestFirst(e.target.value === "newest")}
                >
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                </select>
              </div>
            </div>
            {rows.length === 0 ? (
              <EmptyState
                icon="file"
                title={all.length ? "No listings match" : "You haven't posted anything yet"}
                text={
                  all.length
                    ? "Try a different search or status."
                    : "Found something on campus, or lost something? Post it and the community can help."
                }
                action={
                  !all.length && (
                    <button className="btn btn-primary" onClick={() => go("post")}>
                      Post an item
                    </button>
                  )
                }
              />
            ) : (
              <div className="responsive-table">
                <table>
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th>Reference</th>
                      <th>Location</th>
                      <th>Date posted</th>
                      <th>Status</th>
                      <th>Claims</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((item) => (
                      <tr key={item._id}>
                        <td>
                          <div className="table-item">
                            <img src={coverImage(item)} alt="" />
                            <span>
                              <b>{item.title}</b>
                              <small>
                                {item.category} · {itemTypeLabel(item.type)}
                              </small>
                            </span>
                          </div>
                        </td>
                        <td>{item.ref}</td>
                        <td>{item.location}</td>
                        <td>{formatDate(item.createdAt)}</td>
                        <td>
                          <StatusBadge status={itemStatusLabel(item.status)} />
                        </td>
                        <td>
                          <b>{item.type === "found" ? (claimsPerItem.get(item._id) ?? 0) : "–"}</b>
                        </td>
                        <td>
                          <button
                            className="table-action"
                            onClick={() => go("manage", { id: item._id })}
                          >
                            Manage <Icon name="chevron" size={15} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </Page>
  );
}
