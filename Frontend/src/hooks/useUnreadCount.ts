import { useQuery } from "@tanstack/react-query";
import { listNotifications } from "../api/notifications";
import { useAuth } from "../auth/AuthProvider";

/** Unread notifications of the signed-in user, checked every minute */
export function useUnreadCount() {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ["notifications", "unread"],
    queryFn: () => listNotifications({ limit: 1 }),
    enabled: Boolean(user),
    refetchInterval: 60_000,
  });
  return user ? (query.data?.unreadCount ?? 0) : 0;
}
