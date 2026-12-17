import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "../api/client";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // The API limits requests per IP, so don't refetch eagerly or retry client errors
      refetchOnWindowFocus: false,
      retry: (failures, error) =>
        failures < 1 && error instanceof ApiError && (error.status === 0 || error.status >= 500),
    },
  },
});

/** Call after anything that changes items or claims: they affect each other */
export const invalidateActivity = () =>
  Promise.all(
    ["items", "item", "claims", "claim", "notifications", "stats", "admin"].map((key) =>
      queryClient.invalidateQueries({ queryKey: [key] }),
    ),
  );
