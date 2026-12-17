import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { getAdminStats } from "../api/admin";
import { getHealth } from "../api/stats";
import { useAuth } from "../auth/AuthProvider";
import { useUnreadCount } from "../hooks/useUnreadCount";
import { initials } from "../lib/format";
import { go } from "../lib/router";
import { BADGE_REFRESH_MS } from "../lib/timing";
import type { Route } from "../types/ui";
import { Icon } from "./Icon";
import { Logo } from "./Logo";

export const adminNav: [string, Route, string][] = [
  ["Overview", "admin", "grid"],
  ["Item Listings", "admin-items", "file"],
  ["Claims", "admin-claims", "shield"],
  ["Disputes", "dispute", "alert"],
  ["Users", "admin-users", "user"],
  ["Verifications", "admin-verifications", "check"],
  ["Audit Log", "audit", "list"],
  ["Settings", "profile", "user"],
];

/** Sends a search to the list it most likely belongs to */
function search(text: string) {
  const q = text.trim();
  if (!q) return;
  if (/^clm-/i.test(q)) go("admin-claims", { q });
  else if (q.includes("@")) go("admin-users", { q });
  else go("admin-items", { q });
}

export function AdminShell({
  route,
  children,
  title,
  subtitle,
}: {
  route: Route;
  children: React.ReactNode;
  title: string;
  subtitle: string;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const { user } = useAuth();
  const unread = useUnreadCount();
  const stats = useQuery({ queryKey: ["admin", "stats"], queryFn: getAdminStats });
  const health = useQuery({
    queryKey: ["admin", "health"],
    queryFn: getHealth,
    refetchInterval: BADGE_REFRESH_MS,
    retry: false,
  });
  const badges: Partial<Record<Route, number>> = {
    dispute: stats.data?.claims.openDisputes ?? 0,
    "admin-verifications": stats.data?.users.pendingVerifications ?? 0,
  };
  const up = health.data?.ok === true;

  return (
    <div className="admin-shell">
      <aside className={open ? "open" : ""}>
        <div className="admin-brand">
          <Logo />
          <span>ADMIN</span>
        </div>
        <nav>
          {adminNav.map(([label, target, icon]) => (
            <button
              className={route === target ? "active" : ""}
              onClick={() => {
                go(target);
                setOpen(false);
              }}
              key={target}
            >
              <Icon name={icon} />
              {label}
              {!!badges[target] && <span>{badges[target]}</span>}
            </button>
          ))}
        </nav>
        <div className="admin-user">
          <span className="avatar">{initials(user?.name ?? "")}</span>
          <div>
            <b>{user?.name}</b>
            <small>System Administrator</small>
          </div>
        </div>
      </aside>
      <div className="admin-main">
        <header>
          <button className="icon-btn admin-menu" onClick={() => setOpen(!open)} aria-label="Menu">
            <Icon name="menu" />
          </button>
          <form
            className="mini-search"
            onSubmit={(e) => {
              e.preventDefault();
              search(text);
            }}
          >
            <Icon name="search" />
            <input
              placeholder="Search items, claims or users..."
              aria-label="Search items, claims or users"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </form>
          <button
            className={`icon-btn ${unread ? "notification-dot" : ""}`}
            onClick={() => go("notifications")}
            aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
          >
            <Icon name="bell" />
          </button>
          <button className="avatar" onClick={() => go("profile")} aria-label="Your profile">
            {initials(user?.name ?? "")}
          </button>
        </header>
        <main>
          <div className="admin-page-head">
            <div>
              <span className="eyebrow">Administration</span>
              <h1>{title}</h1>
              <p>{subtitle}</p>
            </div>
            <span className={`live-chip ${health.isPending || up ? "" : "down"}`}>
              <i /> {health.isPending ? "Checking…" : up ? "System operational" : "Can’t reach the server"}
            </span>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
