import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Icon } from "./Icon";
import { Logo } from "./Logo";
import { getAdminStats } from "../api/admin";
import { useAuth } from "../auth/AuthProvider";
import { useUnreadCount } from "../hooks/useUnreadCount";
import { initials } from "../lib/format";
import { go } from "../lib/router";
import type { Route } from "../types/ui";

export const adminNav: [string, Route, string][] = [
  ["Overview", "admin", "grid"],
  ["Item Listings", "admin-items", "file"],
  ["Claims", "admin-claims", "shield"],
  ["Disputes", "dispute", "alert"],
  ["Audit Log", "audit", "list"],
  ["Settings", "profile", "user"],
];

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
  const { user } = useAuth();
  const unread = useUnreadCount();
  const stats = useQuery({ queryKey: ["admin", "stats"], queryFn: getAdminStats });
  const disputes = stats.data?.claims.openDisputes ?? 0;
  return (
    <div className="admin-shell">
      <aside className={open ? "open" : ""}>
        <div className="admin-brand">
          <Logo />
          <span>ADMIN</span>
        </div>
        <nav>
          {adminNav.map(([l, r, i]) => (
            <button
              className={route === r ? "active" : ""}
              onClick={() => {
                go(r);
                setOpen(false);
              }}
              key={r}
            >
              <Icon name={i} />
              {l}
              {l === "Disputes" && disputes > 0 && <span>{disputes}</span>}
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
          <button className="icon-btn admin-menu" onClick={() => setOpen(!open)}>
            <Icon name="menu" />
          </button>
          <div className="mini-search">
            <Icon name="search" />
            <input placeholder="Search items, claims or users..." />
          </div>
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
            <span className="live-chip">
              <i /> System operational
            </span>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
