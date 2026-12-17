import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import * as api from "../api/auth";
import { ApiError, onSessionEnd } from "../api/client";
import { SESSION_FRESH_MS } from "../lib/timing";
import type { User } from "../types/api";

// The session lives in an httpOnly cookie that scripts can't read, so "who is signed in"
// is always whatever GET /auth/me says. Nothing about it is kept in the browser's storage.
export const ME_KEY = ["me"] as const;

/** Cached data that belongs to one account and must not outlive its session */
const PRIVATE_KEYS = ["claims", "claim", "my-items", "notifications", "admin"];

type AuthValue = {
  user: User | null;
  isLoading: boolean;
  /** set when the server couldn't be asked who is signed in */
  error: unknown;
  retry: () => void;
  /** why the last session ended, shown on the sign-in page */
  notice: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<string | null>(null);
  const me = useQuery({
    queryKey: ME_KEY,
    queryFn: api.getMe,
    staleTime: SESSION_FRESH_MS,
    // Picks up verification, role changes and suspension when the tab is returned to
    refetchOnWindowFocus: true,
  });

  const clearPrivate = () =>
    queryClient.removeQueries({
      predicate: (query) => PRIVATE_KEYS.includes(String(query.queryKey[0])),
    });

  useEffect(() => {
    onSessionEnd((error) => {
      // A visitor who never signed in has no session to lose
      if (!queryClient.getQueryData(ME_KEY)) return;
      setNotice(
        error.code === "ACCOUNT_SUSPENDED"
          ? error.message
          : "Your session has ended. Please sign in again.",
      );
      queryClient.setQueryData(ME_KEY, null);
      clearPrivate();
    });
    return () => onSessionEnd(null);
  }, [queryClient]);

  const signIn = async (email: string, password: string) => {
    const user = await api.login(email, password);
    await queryClient.cancelQueries({ queryKey: ME_KEY });
    clearPrivate();
    setNotice(null);
    queryClient.setQueryData(ME_KEY, user);
  };

  const signOut = async () => {
    try {
      await api.logout();
    } catch (error) {
      // Already signed out is fine. Anything else leaves the cookie in place, so don't pretend.
      if (!(error instanceof ApiError && (error.status === 401 || error.status === 403))) {
        throw error;
      }
    }
    // Leave the page first, so a protected screen doesn't send us to the sign-in form
    window.location.hash = "home";
    setNotice(null);
    queryClient.setQueryData(ME_KEY, null);
    clearPrivate();
  };

  return (
    <AuthContext.Provider
      value={{
        user: me.data ?? null,
        isLoading: me.isPending,
        error: me.data === undefined ? me.error : null,
        retry: () => void me.refetch(),
        notice,
        signIn,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
