import { useState } from "react";
import { Icon } from "./Icon";
import { Logo } from "./Logo";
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
              {l === "Disputes" && <span>3</span>}
            </button>
          ))}
        </nav>
        <div className="admin-user">
          <span className="avatar">NA</span>
          <div>
            <b>Nana Addo</b>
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
          <button className="icon-btn notification-dot">
            <Icon name="bell" />
          </button>
          <button className="avatar">NA</button>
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
