import { useState } from "react";
import { Icon } from "./Icon";
import { Logo } from "./Logo";
import { errorMessage } from "../api/client";
import { useAuth } from "../auth/AuthProvider";
import { useUnreadCount } from "../hooks/useUnreadCount";
import { initials } from "../lib/format";
import { isAdmin } from "../lib/roles";
import { go } from "../lib/router";
import type { Route } from "../types/ui";

export function Header({ route }: { route: Route }) {
  const [mobile, setMobile] = useState(false);
  const [profile, setProfile] = useState(false);
  const { user, isLoading, signOut } = useAuth();
  const unread = useUnreadCount();
  const [signOutError, setSignOutError] = useState("");
  const nav: [string, Route][] = [
    ["Home", "home"],
    ["Browse Items", "browse"],
    ["My Claims", "claims"],
    ["My Posted Items", "posted"],
  ];
  return (
    <header className="main-header">
      <div className="header-inner">
        <Logo />
        <nav className={mobile ? "open" : ""}>
          {nav.map(([label, target]) => (
            <button
              key={target}
              className={route === target ? "active" : ""}
              onClick={() => {
                go(target);
                setMobile(false);
              }}
            >
              {label}
            </button>
          ))}
          <button
            className={route === "received" ? "active" : ""}
            onClick={() => {
              go("received");
              setMobile(false);
            }}
          >
            Claims Received
          </button>
        </nav>
        <div className="header-actions">
          <button className="btn btn-primary desktop-action" onClick={() => go("post")}>
            <Icon name="plus" size={17} /> Post a Found Item
          </button>
          {user ? (
            <>
              <button
                className={`icon-btn ${unread ? "notification-dot" : ""}`}
                onClick={() => go("notifications")}
                aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
              >
                <Icon name="bell" />
              </button>
              <div className="profile-wrap">
                <button
                  className="avatar"
                  onClick={() => setProfile(!profile)}
                  aria-label="Profile menu"
                >
                  {initials(user.name)}
                </button>
                {profile && (
                  <div className="profile-menu">
                    <div className="profile-summary">
                      <span className="avatar">{initials(user.name)}</span>
                      <span>
                        <b>{user.name}</b>
                        <small>
                          {isAdmin(user)
                            ? "Administrator"
                            : user.isVerified
                              ? "Verified student"
                              : "Not yet verified"}
                        </small>
                      </span>
                    </div>
                    <button onClick={() => go("profile")}>
                      <Icon name="user" size={17} /> Profile & settings
                    </button>
                    <button onClick={() => go("verify")}>
                      <Icon name="shield" size={17} /> Student verification
                    </button>
                    {isAdmin(user) && (
                      <button onClick={() => go("admin")}>
                        <Icon name="grid" size={17} /> Admin
                      </button>
                    )}
                    {import.meta.env.DEV && (
                      <button onClick={() => go("systems")}>
                        <Icon name="file" size={17} /> System states
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setSignOutError("");
                        signOut().catch((error) => setSignOutError(errorMessage(error)));
                      }}
                    >
                      <Icon name="lock" size={17} /> Sign out
                    </button>
                    {signOutError && <p role="alert">{signOutError}</p>}
                  </div>
                )}
              </div>
            </>
          ) : (
            !isLoading && (
              <button className="btn btn-secondary" onClick={() => go("login")}>
                Sign in
              </button>
            )
          )}
          <button className="icon-btn mobile-menu" onClick={() => setMobile(!mobile)}>
            <Icon name="menu" />
          </button>
        </div>
      </div>
    </header>
  );
}
