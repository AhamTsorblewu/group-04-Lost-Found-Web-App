import { useEffect } from "react";
import { useAuth } from "../auth/AuthProvider";
import { safeNext } from "../lib/router";

/** For the sign-in and sign-up pages: move on once there is a session */
export function useRedirectWhenSignedIn(next: string | null) {
  const { user } = useAuth();
  useEffect(() => {
    // replace(), so the Back button doesn't return to the form
    if (user) window.location.replace(`#${safeNext(next)}`);
  }, [user, next]);
}
