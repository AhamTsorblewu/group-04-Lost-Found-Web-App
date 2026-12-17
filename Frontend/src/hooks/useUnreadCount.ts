import { useQuery } from "@tanstack/react-query";
import { listNotifications } from "../api/notifications";
import { useAuth } from "../auth/AuthProvider";

/** Notification totals of the signed-in user, re-checked every minute */
export function useNotificationSummary() {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ["notifications", "summary"],
    queryFn: () => listNotifications({ limit: 1 }),
    enabled: Boolean(user),
    refetchInterval: 60_000,
  });
  return {
    unread: user ? (query.data?.unreadCount ?? 0) : 0,
    total: query.data?.total,
  };
}

export const useUnreadCount = () => useNotificationSummary().unread;
