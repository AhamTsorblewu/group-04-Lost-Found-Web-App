import { useQuery } from "@tanstack/react-query";
import { listAdminClaims, listAdminItems, getAdminStats, listAudit } from "../../api/admin";
import { AdminShell } from "../../components/AdminShell";
import { useConfig } from "../../config/AppConfig";
import { ItemsTable } from "../../components/AdminTables";
import { Icon } from "../../components/Icon";
import { EmptyState, ErrorState, Loading } from "../../components/States";
import { Stat } from "../../components/Stat";
import { actionIcon, actionLabel, chartScale, weekday } from "../../lib/admin";
import { formatDate, formatNumber, plural, timeAgo, truncate } from "../../lib/format";
import { go } from "../../lib/router";


export function AdminDashboard() {
  const { claimRules } = useConfig();
  const stats = useQuery({ queryKey: ["admin", "stats"], queryFn: getAdminStats });
  const disputes = useQuery({
    queryKey: ["admin", "claims", "disputed-preview"],
    queryFn: () => listAdminClaims({ status: "Disputed", limit: 3 }),
  });
  const recent = useQuery({
    queryKey: ["admin", "items", "recent"],
    queryFn: () => listAdminItems({ limit: 3 }),
  });
  const activity = useQuery({
    queryKey: ["admin", "audit", "recent"],
    queryFn: () => listAudit({ limit: 4 }),
  });

  const s = stats.data;
  const scale = s && chartScale(s.daily);

  return (
    <AdminShell
      route="admin"
      title="Overview"
      subtitle="Monitor platform activity, claims and campus recovery outcomes."
    >
      {stats.isError ? (
        <ErrorState error={stats.error} onRetry={() => stats.refetch()} />
      ) : !s || !scale ? (
        <Loading label="Loading statistics…" />
      ) : (
        <>
          <div className="admin-stats">
            <Stat
              label="Total Items"
              value={formatNumber(s.items.byType.lost + s.items.byType.found)}
              note={`+${s.last7Days.newItems} in ${s.windowDays} days`}
              tone="plum"
            />
            <Stat label="Active Listings" value={formatNumber(s.items.byStatus.active)} />
            <Stat
              label="Claims Awaiting Review"
              value={formatNumber(claimRules.open.reduce((sum, status) => sum + s.claims.byStatus[status], 0))}
              note={`${s.last7Days.newClaims} new in ${s.windowDays} days`}
            />
            <Stat
              label="Items Returned"
              value={formatNumber(s.items.byStatus.returned)}
              note={`${s.last7Days.itemsReturned} in ${s.windowDays} days`}
            />
            <Stat
              label="Disputed Claims"
              value={formatNumber(s.claims.openDisputes)}
              note={s.claims.openDisputes ? "Requires attention" : undefined}
              tone="danger"
            />
          </div>
          <div className="admin-grid">
            <section className="panel span-2">
              <div className="section-head">
                <div>
                  <h2>Recovery activity</h2>
                  <p>Items posted and returned over the last {s.windowDays} days</p>
                </div>
                <select aria-label="Period" disabled>
                  <option>Last {s.windowDays} days</option>
                </select>
              </div>
              <div className="chart">
                <div className="chart-y">
                  {scale.ticks.map((tick) => (
                    <span key={tick}>{tick}</span>
                  ))}
                </div>
                <div className="bars">
                  {s.daily.map((day) => (
                    <div key={day.date} title={`${formatDate(day.date)}: ${day.posted} posted, ${day.returned} returned`}>
                      <span className="bar-a" style={{ height: `${(day.posted / scale.top) * 100}%` }} />
                      <span className="bar-b" style={{ height: `${(day.returned / scale.top) * 100}%` }} />
                      <small>{weekday(day.date)}</small>
                    </div>
                  ))}
                </div>
              </div>
              <div className="chart-legend">
                <span>
                  <i className="a" />
                  Items posted
                </span>
                <span>
                  <i className="b" />
                  Items returned
                </span>
                {scale.empty && <span>No activity in the last {s.windowDays} days</span>}
              </div>
            </section>
            <section className="panel">
              <div className="section-head">
                <h2>Dispute alerts</h2>
                <button className="text-link" onClick={() => go("dispute")}>
                  View all
                </button>
              </div>
              {disputes.isPending ? (
                <Loading />
              ) : disputes.isError ? (
                <ErrorState error={disputes.error} onRetry={() => disputes.refetch()} />
              ) : disputes.data.claims.length === 0 ? (
                <p className="muted-note">No disputes are waiting for review.</p>
              ) : (
                disputes.data.claims.map((claim) => (
                  <div className="alert-row" key={claim.ref}>
                    <span>
                      <Icon name="alert" />
                    </span>
                    <div>
                      <b>{claim.ref}</b>
                      <p>{truncate(claim.dispute?.reason ?? "", 70)}</p>
                      <small>{timeAgo(claim.dispute?.openedAt)}</small>
                    </div>
                    <button aria-label={`Open ${claim.ref}`} onClick={() => go("dispute", { ref: claim.ref })}>
                      <Icon name="chevron" />
                    </button>
                  </div>
                ))
              )}
            </section>
            <section className="panel span-2">
              <div className="section-head">
                <h2>Recent listings</h2>
                <button className="text-link" onClick={() => go("admin-items")}>
                  Manage listings
                </button>
              </div>
              {recent.isPending ? (
                <Loading />
              ) : recent.isError ? (
                <ErrorState error={recent.error} onRetry={() => recent.refetch()} />
              ) : recent.data.items.length === 0 ? (
                <p className="muted-note">No listings yet.</p>
              ) : (
                <ItemsTable items={recent.data.items} compact />
              )}
            </section>
            <section className="panel">
              <div className="section-head">
                <h2>Recent activity</h2>
                <button className="text-link" onClick={() => go("audit")}>
                  Audit log
                </button>
              </div>
              {activity.isPending ? (
                <Loading />
              ) : activity.isError ? (
                <ErrorState error={activity.error} onRetry={() => activity.refetch()} />
              ) : activity.data.entries.length === 0 ? (
                <EmptyState icon="list" title="Nothing yet" text="Platform activity will appear here." />
              ) : (
                activity.data.entries.map((entry) => (
                  <div className="activity-mini" key={entry._id}>
                    <span className="activity-icon">
                      <Icon name={actionIcon(entry.action)} />
                    </span>
                    <span>
                      <b>{actionLabel(entry.action)}</b>
                      <small>
                        {entry.targetRef ?? plural(1, "record")} · {timeAgo(entry.at)}
                      </small>
                    </span>
                  </div>
                ))
              )}
            </section>
          </div>
        </>
      )}
    </AdminShell>
  );
}
