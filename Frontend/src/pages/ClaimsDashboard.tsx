import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { getMyClaims, getReceivedClaims } from "../api/claims";
import { Icon } from "../components/Icon";
import { Page } from "../components/Page";
import { EmptyState, ErrorState, Loading } from "../components/States";
import { Stat } from "../components/Stat";
import { StatusBadge } from "../components/StatusBadge";
import { coverImage, DAY_MS, formatDate, timeAgo } from "../lib/format";
import { go } from "../lib/router";
import { useConfig } from "../config/AppConfig";
import type { ClaimStatus } from "../types/api";

export function ClaimsDashboard({ received = false }: { received?: boolean }) {
  const { claimStatuses, claimRules } = useConfig();
  const UNDECIDED = claimRules.open;
  const query = useQuery({
    queryKey: ["claims", received ? "received" : "mine"],
    queryFn: () => (received ? getReceivedClaims() : getMyClaims()),
  });
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ClaimStatus | "">("");
  const [newestFirst, setNewestFirst] = useState(true);

  const all = query.data ?? [];
  const count = (statuses: ClaimStatus[]) => all.filter((c) => statuses.includes(c.status)).length;
  const newToday = all.filter((c) => Date.now() - +new Date(c.createdAt) < DAY_MS).length;

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const list = all.filter(
      (c) =>
        (!status || c.status === status) &&
        (!needle ||
          [c.item?.title, c.ref, received ? c.claimant?.name : c.finder?.name].some((text) =>
            text?.toLowerCase().includes(needle),
          )),
    );
    // The API returns newest first
    return newestFirst ? list : [...list].reverse();
  }, [all, search, status, newestFirst, received]);

  return (
    <Page
      route={received ? "received" : "claims"}
      title={received ? "Claims Received" : "My Claims"}
      subtitle={
        received
          ? "Review ownership claims submitted for items you posted."
          : "Track your claims and stay updated on your lost belongings."
      }
      action={
        received ? (
          <button className="btn btn-secondary" onClick={() => go("posted")}>
            View my listings
          </button>
        ) : undefined
      }
    >
      {query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : query.isPending ? (
        <Loading label="Loading claims…" />
      ) : (
        <>
          <div className="stats-grid">
            <Stat
              label={received ? "Pending" : "Total Claims"}
              value={String(received ? count(UNDECIDED) : all.length)}
              note={received ? (newToday ? `${newToday} new today` : undefined) : "All time"}
              tone="plum"
            />
            <Stat
              label={received ? "Approved" : "Pending"}
              value={String(received ? count(["Approved", "Returned"]) : count(UNDECIDED))}
            />
            <Stat
              label={received ? "Rejected" : "Approved"}
              value={String(received ? count(["Rejected"]) : count(["Approved", "Returned"]))}
            />
            <Stat
              label={received ? "Disputed" : "Rejected"}
              value={String(received ? count(["Disputed"]) : count(["Rejected"]))}
              tone="danger"
            />
          </div>
          <div className="table-card">
            <div className="table-tools">
              <div className="mini-search">
                <Icon name="search" />
                <input
                  placeholder={received ? "Search claims or claimants" : "Search your claims"}
                  aria-label="Search claims"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div>
                <select
                  aria-label="Filter by status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ClaimStatus | "")}
                >
                  <option value="">All statuses</option>
                  {claimStatuses.map((s) => (
                    <option key={s}>{s}</option>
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
                title={all.length ? "No claims match" : received ? "No claims yet" : "You haven't made any claims"}
                text={
                  all.length
                    ? "Try a different search or status."
                    : received
                      ? "When someone claims an item you posted, it will appear here."
                      : "Found your belongings in the listings? Open the item and claim it."
                }
                action={
                  !all.length && !received && (
                    <button className="btn btn-primary" onClick={() => go("browse")}>
                      Browse items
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
                      {received && <th>Claimant</th>}
                      <th>Submitted</th>
                      <th>Status</th>
                      <th>Last updated</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((claim) => (
                      <tr
                        key={claim.ref}
                        className={UNDECIDED.includes(claim.status) ? "attention" : ""}
                      >
                        <td>
                          <div className="table-item">
                            <img src={coverImage(claim.item)} alt="" />
                            <b>{claim.item?.title ?? "Removed listing"}</b>
                          </div>
                        </td>
                        <td>{claim.ref}</td>
                        {received && <td>{claim.claimant?.name ?? "Former user"}</td>}
                        <td>{formatDate(claim.createdAt)}</td>
                        <td>
                          <StatusBadge status={claim.status} />
                        </td>
                        <td>{timeAgo(claim.updatedAt)}</td>
                        <td>
                          <button
                            className="table-action"
                            onClick={() =>
                              go(received ? "review" : "claim-detail", { ref: claim.ref })
                            }
                          >
                            View <Icon name="chevron" size={15} />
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
