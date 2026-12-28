// The rules of the application (categories, statuses, field and upload limits, registration
// options) belong to the backend. They are fetched once, before anything is shown, so every
// screen reads the same values the API enforces instead of keeping its own copy.
import { useQuery } from "@tanstack/react-query";
import { createContext, useContext, type ReactNode } from "react";
import { getConfig } from "../api/config";
import { ErrorState, Loading } from "../components/States";
import type { AppConfig } from "../types/api";

const ConfigContext = createContext<AppConfig | null>(null);

export function ConfigProvider({ children }: { children: ReactNode }) {
  const query = useQuery({
    queryKey: ["config"],
    queryFn: getConfig,
    // Changes only when the server is redeployed
    staleTime: Infinity,
  });

  // Nothing else can render yet, so these two screens stand alone, centred on the page
  if (query.isError) {
    return (
      <div className="verify-wrap">
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      </div>
    );
  }
  if (!query.data) {
    return (
      <div className="verify-wrap">
        <Loading />
      </div>
    );
  }
  return <ConfigContext.Provider value={query.data}>{children}</ConfigContext.Provider>;
}

export function useConfig() {
  const value = useContext(ConfigContext);
  if (!value) throw new Error("useConfig must be used inside ConfigProvider");
  return value;
}

/** An example address for the sign-in and sign-up forms: at the university's own domain when registration is limited to one */
export const emailPlaceholder = (account: AppConfig["account"]) =>
  `name@${account.allowedEmailDomain ?? "university.edu"}`;
