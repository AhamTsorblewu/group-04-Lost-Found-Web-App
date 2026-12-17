import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { listAudit } from "../../api/admin";
import { AdminShell } from "../../components/AdminShell";
import { AuditTable } from "../../components/AdminTables";
import { Pagination } from "../../components/Pagination";
import { EmptyState, ErrorState, Loading } from "../../components/States";
import { AUDIT_GROUPS } from "../../lib/admin";

export function AuditLog() {
  const [action, setAction] = useState("");
  const [target, setTarget] = useState("");
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ["admin", "audit", { action, target, page }],
    queryFn: () =>
      listAudit({
        action: action || undefined,
        targetType: (target || undefined) as "user" | "item" | "claim" | undefined,
        page,
      }),
    placeholderData: keepPreviousData,
  });

  return (
    <AdminShell
      route="audit"
      title="Audit Log"
      subtitle="A complete, immutable record of important platform activity."
    >
      <div className="table-card">
        <div className="table-tools audit-tools">
          <div />
          <div>
            <select
              aria-label="Filter by event"
              value={action}
              onChange={(e) => {
                setAction(e.target.value);
                setPage(1);
              }}
            >
              {AUDIT_GROUPS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by record type"
              value={target}
              onChange={(e) => {
                setTarget(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All records</option>
              <option value="claim">Claims</option>
              <option value="item">Listings</option>
              <option value="user">Users</option>
            </select>
          </div>
        </div>
        {query.isError ? (
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        ) : !query.data ? (
          <Loading />
        ) : query.data.entries.length === 0 ? (
          <EmptyState icon="list" title="No entries" text="Nothing has been recorded for this filter." />
        ) : (
          <AuditTable entries={query.data.entries} />
        )}
        <Pagination page={page} pages={query.data?.pages ?? 1} onChange={setPage} />
      </div>
    </AdminShell>
  );
}
