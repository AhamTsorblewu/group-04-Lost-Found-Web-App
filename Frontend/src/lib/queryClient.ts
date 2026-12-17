import { MutationCache, QueryClient } from "@tanstack/react-query";
import { ApiError } from "../api/client";
import { DATA_FRESH_MS } from "./timing";
import { sendToVerification } from "./verification";

export const queryClient = new QueryClient({
  mutationCache: new MutationCache({
    // Set when the server requires verified students for posting and claiming
    onError: (error) => void sendToVerification(error),
  }),
  defaultOptions: {
    queries: {
      staleTime: DATA_FRESH_MS,
      // The API limits requests per IP, so don't refetch eagerly or retry client errors
      refetchOnWindowFocus: false,
      retry: (failures, error) =>
        failures < 1 && error instanceof ApiError && (error.status === 0 || error.status >= 500),
    },
  },
});

// Things other people can change (claims, notifications, your listings) are re-read whenever
// a screen opens, so a decision made elsewhere shows up straight away
for (const key of ["claims", "claim", "my-items", "notifications"]) {
  queryClient.setQueryDefaults([key], { staleTime: 0 });
}

/** Call after anything that changes items or claims: they affect each other */
export const invalidateActivity = () =>
  Promise.all(
    ["items", "item", "my-items", "claims", "claim", "notifications", "stats", "admin"].map((key) =>
      queryClient.invalidateQueries({ queryKey: [key] }),
    ),
  );
