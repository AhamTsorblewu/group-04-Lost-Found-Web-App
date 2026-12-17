import { useEffect, type ReactNode } from "react";
import { Page } from "../components/Page";
import { EmptyState, ErrorState, Loading } from "../components/States";
import { ROLES } from "../lib/roles";
import { go } from "../lib/router";
import type { Role } from "../types/api";
import type { Route } from "../types/ui";
import { useAuth } from "./AuthProvider";

// Decides what to show, not what is allowed: the API enforces access on every request.
export function RequireRole({
  role,
  route,
  children,
}: {
  role: Role;
  route: Route;
  children: ReactNode;
}) {
  const { user, isLoading, error, retry } = useAuth();
  const signedOut = !isLoading && !error && !user;

  useEffect(() => {
    if (!signedOut) return;
    const current = window.location.hash.replace("#", "");
    // Skip if the user is already on the way somewhere else (e.g. just signed out)
    if (current.split("?")[0] !== route) return;
    window.location.replace(`#login?${new URLSearchParams({ next: current })}`);
  }, [signedOut, route]);

  if (user && (role === ROLES.user || user.role === role)) return <>{children}</>;

  return (
    <Page route={route}>
      {error ? (
        <ErrorState error={error} onRetry={retry} />
      ) : user ? (
        <EmptyState
          icon="lock"
          title="Administrators only"
          text="Your account doesn't have access to this page."
          action={
            <button className="btn btn-secondary" onClick={() => go("home")}>
              Return home
            </button>
          }
        />
      ) : (
        <Loading />
      )}
    </Page>
  );
}
