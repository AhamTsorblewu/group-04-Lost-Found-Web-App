import { useQuery } from "@tanstack/react-query";
import { listNotifications } from "../api/notifications";
import { useAuth } from "../auth/AuthProvider";
import { BADGE_REFRESH_MS } from "../lib/timing";

/** Notification totals of the signed-in user, re-checked regularly */
export function useNotificationSummary() {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ["notifications", "summary"],
    queryFn: () => listNotifications({ limit: 1 }),
    enabled: Boolean(user),
    refetchInterval: BADGE_REFRESH_MS,
  });
  return {
    unread: user ? (query.data?.unreadCount ?? 0) : 0,
    total: query.data?.total,
  };
}

export const useUnreadCount = () => useNotificationSummary().unread;
