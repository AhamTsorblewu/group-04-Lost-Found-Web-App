import { useMutation, useQuery } from "@tanstack/react-query";
import { keepPreviousData } from "@tanstack/react-query";
import { useState } from "react";
import { adminRemoveItem, getAdminStats, listAdminClaims, listAdminItems } from "../../api/admin";
import { errorMessage } from "../../api/client";
import { AdminShell } from "../../components/AdminShell";
import { useConfig } from "../../config/AppConfig";
import { ClaimsTable, ItemsTable } from "../../components/AdminTables";
import { FormField } from "../../components/FormField";
import { Icon } from "../../components/Icon";
import { Modal } from "../../components/Modal";
import { Pagination } from "../../components/Pagination";
import { Banner, EmptyState, ErrorState, Loading } from "../../components/States";
import { Stat } from "../../components/Stat";
import { useDebounced } from "../../hooks/useDebounced";
import { invalidateActivity } from "../../lib/queryClient";
import { formatNumber, itemTypeLabel } from "../../lib/format";
import type { Category, ClaimStatus, Item, ItemStatus, ItemType } from "../../types/api";

export function AdminListPage({
  kind,
  initialQuery = "",
}: {
  kind: "items" | "claims";
  initialQuery?: string;
}) {
  const { limits, categories, itemTypes, itemStatuses, claimStatuses, claimRules } = useConfig();
  const [search, setSearch] = useState(initialQuery);
  const q = useDebounced(search.trim());
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [type, setType] = useState("");
  const [page, setPage] = useState(1);
  const [removing, setRemoving] = useState<Item | null>(null);
  const [reason, setReason] = useState("");
  const [removed, setRemoved] = useState("");

  const stats = useQuery({ queryKey: ["admin", "stats"], queryFn: getAdminStats });
  const itemList = useQuery({
    queryKey: ["admin", "items", { q, status, category, type, page }],
    queryFn: () =>
      listAdminItems({
        q: q || undefined,
        status: (status || undefined) as ItemStatus | undefined,
        category: (category || undefined) as Category | undefined,
        type: (type || undefined) as ItemType | undefined,
        page,
      }),
    placeholderData: keepPreviousData,
    enabled: kind === "items",
  });
  const claimList = useQuery({
    queryKey: ["admin", "claims", { q, status, page }],
    queryFn: () =>
      listAdminClaims({ q: q || undefined, status: (status || undefined) as ClaimStatus | undefined, page }),
    placeholderData: keepPreviousData,
    enabled: kind === "claims",
  });
  const list = kind === "items" ? itemList : claimList;

  const remove = useMutation({
    mutationFn: () => adminRemoveItem(removing!._id, reason.trim() || undefined),
    onSuccess: async () => {
      await invalidateActivity();
      setRemoved(`${removing!.ref} was removed and its owner has been told.`);
      setRemoving(null);
      setReason("");
    },
  });

  const s = stats.data;
  const pages = list.data?.pages ?? 1;
  const loaded = kind === "items" ? itemList.data?.items : claimList.data?.claims;
  const filter = (set: (value: string) => void) => (e: { target: { value: string } }) => {
    set(e.target.value);
    setPage(1);
  };

  return (
    <AdminShell
      route={kind === "items" ? "admin-items" : "admin-claims"}
      title={kind === "items" ? "Item Listings" : "Claims Management"}
      subtitle={
        kind === "items"
          ? "Review and manage listings across the FindIt UG platform."
          : "Oversee claims and intervene when disputes or escalations require attention."
      }
    >
      {s && (
        <div className="stats-grid admin-summary">
          {kind === "items" ? (
            <>
              <Stat label="All Listings" value={formatNumber(s.items.byType.lost + s.items.byType.found)} />
              <Stat label="Active" value={formatNumber(s.items.byStatus.active)} />
              <Stat label="Returned" value={formatNumber(s.items.byStatus.returned)} />
              <Stat label="Removed" value={formatNumber(s.items.byStatus.removed)} tone="danger" />
            </>
          ) : (
            <>
              <Stat label="All Claims" value={formatNumber(Object.values(s.claims.byStatus).reduce((a, b) => a + b, 0))} />
              <Stat label="Pending" value={formatNumber(claimRules.open.reduce((sum, status) => sum + s.claims.byStatus[status], 0))} />
              <Stat label="Approved" value={formatNumber(s.claims.byStatus.Approved + s.claims.byStatus.Returned)} />
              <Stat label="Disputed" value={formatNumber(s.claims.openDisputes)} tone="danger" />
            </>
          )}
        </div>
      )}
      {removed && <Banner tone="success">{removed}</Banner>}
      <div className="table-card">
        <div className="table-tools">
          <div className="mini-search">
            <Icon name="search" />
            <input
              placeholder={kind === "items" ? "Search title, reference or location..." : "Search by claim reference..."}
              aria-label={`Search ${kind}`}
              value={search}
              onChange={filter(setSearch)}
            />
          </div>
          <div>
            <select aria-label="Filter by status" value={status} onChange={filter(setStatus)}>
              <option value="">All statuses</option>
              {(kind === "items" ? itemStatuses : claimStatuses).map((value) => (
                <option key={value} value={value}>
                  {value.charAt(0).toUpperCase() + value.slice(1)}
                </option>
              ))}
            </select>
            {kind === "items" && (
              <>
                <select aria-label="Filter by category" value={category} onChange={filter(setCategory)}>
                  <option value="">All categories</option>
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <select aria-label="Filter by type" value={type} onChange={filter(setType)}>
                  <option value="">Lost and found</option>
                  {itemTypes.map((t) => (
                    <option key={t} value={t}>
                      {itemTypeLabel(t)}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>
        </div>
        {list.isError ? (
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        ) : !loaded ? (
          <Loading />
        ) : loaded.length === 0 ? (
          <EmptyState icon="search" title="Nothing matches" text="Try a different search or filter." />
        ) : kind === "items" ? (
          <ItemsTable items={itemList.data!.items} onRemove={setRemoving} />
        ) : (
          <ClaimsTable claims={claimList.data!.claims} />
        )}
        <Pagination page={page} pages={pages} onChange={setPage} />
      </div>
      {removing && (
        <Modal title="Remove this listing?" onClose={() => !remove.isPending && setRemoving(null)}>
          <div className="modal-item">
            <span>
              <b>{removing.title}</b>
              <small>{removing.ref}</small>
            </span>
          </div>
          <p>
            The listing disappears for everyone and open claims on it are rejected. The owner is
            notified and this is recorded in the audit log.
          </p>
          <FormField label="Reason (shared with the owner)">
            <textarea
              className="short"
              maxLength={limits.shortNote}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </FormField>
          {remove.isError && <Banner tone="error">{errorMessage(remove.error)}</Banner>}
          <div className="modal-actions">
            <button className="btn btn-secondary" disabled={remove.isPending} onClick={() => setRemoving(null)}>
              Cancel
            </button>
            <button className="btn btn-danger" disabled={remove.isPending} onClick={() => remove.mutate()}>
              {remove.isPending ? "Removing…" : "Remove listing"}
            </button>
          </div>
        </Modal>
      )}
    </AdminShell>
  );
}
