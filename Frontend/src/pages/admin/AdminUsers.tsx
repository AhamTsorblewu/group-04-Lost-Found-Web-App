import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { getAdminStats, listUsers, setUserStatus } from "../../api/admin";
import { errorMessage } from "../../api/client";
import { useAuth } from "../../auth/AuthProvider";
import { AdminShell } from "../../components/AdminShell";
import { useConfig } from "../../config/AppConfig";
import { FormField } from "../../components/FormField";
import { Icon } from "../../components/Icon";
import { Modal } from "../../components/Modal";
import { Pagination } from "../../components/Pagination";
import { Banner, EmptyState, ErrorState, Loading } from "../../components/States";
import { Stat } from "../../components/Stat";
import { useDebounced } from "../../hooks/useDebounced";
import { formatDate, formatNumber, initials } from "../../lib/format";
import { isAdmin, ROLES } from "../../lib/roles";
import { invalidateActivity } from "../../lib/queryClient";
import type { User, UserStatus, VerificationStatus } from "../../types/api";

const VERIFICATION: [VerificationStatus, string][] = [
  ["approved", "Verified"],
  ["pending", "Awaiting review"],
  ["rejected", "Rejected"],
  ["none", "Not submitted"],
];

export function AdminUsers({ initialQuery = "" }: { initialQuery?: string }) {
  const { limits } = useConfig();
  const { user: me } = useAuth();
  const [search, setSearch] = useState(initialQuery);
  const q = useDebounced(search.trim());
  const [status, setStatus] = useState("");
  const [verification, setVerification] = useState("");
  const [page, setPage] = useState(1);
  const [target, setTarget] = useState<User | null>(null);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");

  const stats = useQuery({ queryKey: ["admin", "stats"], queryFn: getAdminStats });
  const list = useQuery({
    queryKey: ["admin", "users", { q, status, verification, page }],
    queryFn: () =>
      listUsers({
        role: ROLES.user,
        q: q || undefined,
        status: (status || undefined) as UserStatus | undefined,
        verification: (verification || undefined) as VerificationStatus | undefined,
        page,
      }),
    placeholderData: keepPreviousData,
  });

  const nextStatus: UserStatus = target?.status === "suspended" ? "active" : "suspended";
  const change = useMutation({
    mutationFn: () => setUserStatus(target!._id, nextStatus, note.trim() || undefined),
    onSuccess: async () => {
      await invalidateActivity();
      setMessage(
        nextStatus === "suspended"
          ? `${target!.name} is suspended and signed out.`
          : `${target!.name} can sign in again.`,
      );
      setTarget(null);
      setNote("");
    },
  });

  const s = stats.data?.users;
  const filter = (set: (value: string) => void) => (e: { target: { value: string } }) => {
    set(e.target.value);
    setPage(1);
  };

  return (
    <AdminShell
      route="admin-users"
      title="Users"
      subtitle="Find students, review their standing and suspend accounts that break the rules."
    >
      {s && (
        <div className="stats-grid admin-summary">
          <Stat label="All Users" value={formatNumber(s.total)} />
          <Stat label="Active" value={formatNumber(s.active)} />
          <Stat label="Suspended" value={formatNumber(s.suspended)} tone="danger" />
          <Stat label="Verified" value={formatNumber(s.verified)} />
        </div>
      )}
      {message && <Banner tone="success">{message}</Banner>}
      <div className="table-card">
        <div className="table-tools">
          <div className="mini-search">
            <Icon name="search" />
            <input
              placeholder="Search name, email or student ID..."
              aria-label="Search users"
              value={search}
              onChange={filter(setSearch)}
            />
          </div>
          <div>
            <select aria-label="Filter by status" value={status} onChange={filter(setStatus)}>
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
            </select>
            <select aria-label="Filter by verification" value={verification} onChange={filter(setVerification)}>
              <option value="">Any verification</option>
              {VERIFICATION.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
        {list.isError ? (
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        ) : !list.data ? (
          <Loading />
        ) : list.data.users.length === 0 ? (
          <EmptyState icon="user" title="No users match" text="Try a different search or filter." />
        ) : (
          <div className="responsive-table">
            <table>
              <thead>
                <tr>
                  <th>User</th>
                  <th>Student ID</th>
                  <th>Programme</th>
                  <th>Joined</th>
                  <th>Verification</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {list.data.users.map((u) => (
                  <tr key={u._id}>
                    <td>
                      <div className="table-item">
                        <span className="avatar">{initials(u.name)}</span>
                        <span>
                          <b>{u.name}</b>
                          <small>{u.email}</small>
                        </span>
                      </div>
                    </td>
                    <td>{u.studentId ?? "—"}</td>
                    <td>{u.programme ?? "—"}</td>
                    <td>{formatDate(u.createdAt)}</td>
                    <td>{VERIFICATION.find(([value]) => value === (u.verification?.status ?? "none"))?.[1]}</td>
                    <td>
                      <span className={`status ${u.status === "active" ? "status-approved" : "status-rejected"}`}>
                        {u.status === "active" ? "Active" : "Suspended"}
                      </span>
                    </td>
                    <td>
                      {!isAdmin(u) && u._id !== me?._id && (
                        <button
                          className={`table-action ${u.status === "active" ? "danger-action" : ""}`}
                          aria-label={`${u.status === "active" ? "Suspend" : "Reactivate"} ${u.name}`}
                          onClick={() => {
                            setMessage("");
                            setTarget(u);
                          }}
                        >
                          {u.status === "active" ? "Suspend" : "Reactivate"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} pages={list.data?.pages ?? 1} onChange={setPage} />
      </div>
      {target && (
        <Modal
          title={nextStatus === "suspended" ? "Suspend this account?" : "Reactivate this account?"}
          onClose={() => !change.isPending && setTarget(null)}
        >
          <div className="modal-item">
            <span className="avatar">{initials(target.name)}</span>
            <span>
              <b>{target.name}</b>
              <small>{target.email}</small>
            </span>
          </div>
          <p>
            {nextStatus === "suspended"
              ? "They are signed out straight away and can't sign in again until you reactivate the account. This is recorded in the audit log."
              : "They will be able to sign in again. This is recorded in the audit log."}
          </p>
          <FormField label="Note (optional, kept in the audit log)">
            <textarea className="short" maxLength={limits.shortNote} value={note} onChange={(e) => setNote(e.target.value)} />
          </FormField>
          {change.isError && <Banner tone="error">{errorMessage(change.error)}</Banner>}
          <div className="modal-actions">
            <button className="btn btn-secondary" disabled={change.isPending} onClick={() => setTarget(null)}>
              Cancel
            </button>
            <button
              className={`btn ${nextStatus === "suspended" ? "btn-danger" : "btn-primary"}`}
              disabled={change.isPending}
              onClick={() => change.mutate()}
            >
              {change.isPending ? "Saving…" : nextStatus === "suspended" ? "Suspend account" : "Reactivate"}
            </button>
          </div>
        </Modal>
      )}
    </AdminShell>
  );
}
